import { sql } from '@payloadcms/db-postgres';
import type { Payload } from 'payload';
import type { Found } from './answer';
import { type EuropeanTable, europeanCup, readEuropean, readMatches, readTable, type TableRow, TEAM } from './espn';
import { readGames, seasonOf, TEAM_CODE } from './euroleague';
import { type Facts, FACTS, FRIENDLY, matchName, matchTitle, type Source, SOURCES, type Sport, TIME_CHANGED } from './labels';
import { allowed, moved, pair } from './pair';
import { addTask } from './tasks';

const LARGEST = 5_000_000;

async function get(host: string, path: string): Promise<unknown> {
  const response = await fetch(`${process.env.MATCH_FEED ?? host}${path}`, { cache: 'no-store', signal: AbortSignal.timeout(20_000) });
  const text = response.ok ? await response.text() : '';
  if (!text || text.length > LARGEST) throw new Error(`answered ${response.status}`);
  return JSON.parse(text);
}

/** `europe` is null when there is no such competition this season, and absent when the last table stays. */
type Answer = { matches: Found[] | null; table?: TableRow[] | null; europe?: EuropeanTable | null };

async function european(host: string, matches: Found[]) {
  const cup = europeanCup(matches);
  if (!cup) return null;
  try {
    return readEuropean(await get(host, `/apis/v2/sports/soccer/${cup.league}/standings`), cup.competition, matches) ?? undefined;
  } catch (error) {
    console.error('No European table from ESPN:', error);
  }
}

async function football(): Promise<Answer> {
  const [host, team] = ['https://site.api.espn.com', `/apis/site/v2/sports/soccer/all/teams/${TEAM}/schedule`];
  const [coming, played, table] = await Promise.allSettled([get(host, `${team}?fixture=true`), get(host, team), get(host, '/apis/v2/sports/soccer/tur.1/standings')]);
  for (const answer of [coming, played, table]) if (answer.status === 'rejected') console.error('No football from ESPN:', answer.reason);
  const matches = coming.status === 'fulfilled' && played.status === 'fulfilled' ? readMatches(coming.value, played.value) : null;
  return {
    matches, europe: matches ? await european(host, matches) : undefined,
    table: table.status === 'fulfilled' ? readTable(table.value) : null, // without one the last table stays
  };
}

async function basketball(): Promise<Answer> {
  try {
    return { matches: readGames(await get('https://api-live.euroleague.net', `/v2/competitions/E/seasons/${seasonOf(new Date())}/games?teamCode=${TEAM_CODE}&limit=200`)) };
  } catch (error) {
    console.error('No basketball from the EuroLeague:', error);
    return { matches: null };
  }
}

/** The one place that knows where matches come from. Another source needs a line here, its own `read...` and a name in `SOURCES`. */
const ASK: Record<Source, () => Promise<Answer>> = { espn: football, euroleague: basketball };

export const factsOf = (from: object) => Object.fromEntries(FACTS.map((name) => [name, (from as Facts)[name] ?? null])) as Facts;

/** A match as the source gives it. A friendly stays hidden until the board shows it (D2). */
export const newMatch = (payload: Payload, sport: Sport, facts: Facts) =>
  payload.create({ collection: 'matches', data: { sport, ...facts, title: matchTitle(facts), corrected: [], hidden: facts.competition === FRIENDLY } });

export const doubtTitle = (facts: Facts) => `Bu maç listede var mı? ${matchName(facts)}`;

/** The matches this source does not know yet. */
export async function freeMatches(payload: Payload, source: Source) {
  const { rows } = await payload.db.drizzle.execute(sql`SELECT id FROM matches m WHERE NOT EXISTS (SELECT 1 FROM match_sources s WHERE s.match_id = m.id AND s.source = ${source})`);
  if (!rows.length) return [];
  const { docs } = await payload.find({ collection: 'matches', where: { id: { in: rows.map(({ id }) => id as number) } }, depth: 0, pagination: false });
  return docs.map((one) => ({ ...factsOf(one), id: one.id, sport: one.sport }));
}

async function store(payload: Payload, source: Source, { externalId, ...facts }: Found, now: string) {
  const { sport } = SOURCES[source];
  const { docs: [known] } = await payload.find({ collection: 'match-sources', where: { and: [{ source: { equals: source } }, { externalId: { equals: externalId } }] }, depth: 0, limit: 1 });
  const data = facts as unknown as Record<string, unknown>;
  if (!known) {
    const hit = pair(facts, sport, await freeMatches(payload, source));
    if (hit && 'doubt' in hit) {
      await payload.create({ collection: 'match-sources', data: { source, externalId, data, seenAt: now } });
      return addTask(payload, { title: doubtTitle(facts), link: '/maclar', dueOn: facts.kickoff });
    }
    const match = hit ? hit.match : (await newMatch(payload, sport, facts)).id;
    await payload.create({ collection: 'match-sources', data: { source, externalId, match, data, seenAt: now } });
    if (!hit) return;
    return write(payload, match, facts, null);
  }
  await payload.update({ collection: 'match-sources', id: known.id, data: { data, seenAt: now, missing: false } });
  if (known.match) await write(payload, known.match as number, facts, factsOf(known.data as object));
}

/** Only what the board did not correct. Tells the board when a time or a date fell away that people counted on. */
export async function write(payload: Payload, id: number, facts: Facts, before: Facts | null) {
  const match = await payload.findByID({ collection: 'matches', id, depth: 0 });
  const present = factsOf(match);
  const change = allowed(facts, present, (match.corrected as string[] | null) ?? []);
  if (Object.keys(change).length) await payload.update({ collection: 'matches', id, data: { ...change, title: matchTitle({ ...present, ...change }) } });
  if (match.hidden || Date.parse(present.kickoff) < Date.now() - 86_400_000) return;
  const tell = (title: string) => addTask(payload, { title: `${title}: ${matchName({ ...present, ...change })}`, link: `/maclar/${id}`, dueOn: change.kickoff ?? present.kickoff });
  if (change.state === 'postponed') await tell('Maç ertelendi');
  else if (change.state === 'cancelled') await tell('Maç iptal edildi');
  else if (change.kickoff && moved(present, { ...present, ...change })) await tell(TIME_CHANGED);
  else if (before && moved(before, facts) && !change.kickoff && Date.parse(facts.kickoff) !== Date.parse(present.kickoff)) await tell('Kaynak başka bir saat veriyor, düzeltmen geçerli');
}

/** A match that is no longer in the answer is never removed. The board hears it once. */
async function missing(payload: Payload, source: Source, found: Found[], now: string) {
  const { docs } = await payload.find({ collection: 'match-sources', where: { and: [{ source: { equals: source } }, { missing: { not_equals: true } }, { externalId: { not_in: found.map(({ externalId }) => externalId) } }, { 'match.state': { equals: 'scheduled' } }, { 'match.kickoff': { greater_than: now } }] }, depth: 1, pagination: false });
  for (const { id, match } of docs) {
    if (!match || typeof match !== 'object') continue;
    await payload.update({ collection: 'match-sources', id, data: { missing: true } });
    if (!match.hidden) await addTask(payload, { title: `Maç kaynakta artık yok: ${matchName(match as Facts)}`, link: `/maclar/${match.id}`, dueOn: match.kickoff });
  }
}

/** Called every hour, asks the sources about every four hours. With `soon` someone asked for it, at most every five minutes. Says whether everything came in. */
export async function takeInMatches(payload: Payload, soon = false): Promise<'done' | 'failed' | 'not-yet'> {
  const db = payload.db.drizzle;
  // Taken by one round only, also when two run at the same time.
  const { rows } = await db.execute(sql`UPDATE match_source SET checked_at = now() WHERE active AND (checked_at IS NULL OR checked_at < now() - ${soon ? '5 minutes' : '3 hours 30 minutes'}::interval) RETURNING id`);
  if (!rows.length) return 'not-yet';
  const now = new Date().toISOString();
  const answers = await Promise.all((Object.keys(ASK) as Source[]).map(async (source) => ({ source, ...(await ASK[source]()) })));
  for (const { source, matches, table, europe } of answers) {
    if (table) await db.execute(sql`UPDATE match_source SET standings = ${JSON.stringify(table)}::jsonb, standings_at = now()`);
    if (europe !== undefined) await db.execute(sql`UPDATE match_source SET europe = ${europe && JSON.stringify(europe)}::jsonb, europe_at = now()`);
    if (!matches?.length) continue; // refused, or a season that is not planned yet
    for (const match of matches) await store(payload, source, match, now);
    await missing(payload, source, matches, now);
  }
  // One that fails does not stop the other, but the board hears it after two days.
  if (answers.some(({ matches }) => !matches)) return 'failed';
  await db.execute(sql`UPDATE match_source SET succeeded_at = now()`);
  return 'done';
}
