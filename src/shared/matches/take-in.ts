import { sql } from '@payloadcms/db-postgres';
import type { Payload } from 'payload';
import { type Found, readMatches, readTable, TEAM } from './espn';
import { type Facts, FACTS, FRIENDLY, matchName, matchTitle, type Sport, TIME_CHANGED } from './labels';
import { allowed, moved, pair } from './pair';
import { addTask } from './tasks';

/** The one place that knows where football comes from. A list of the club itself would need its own `read...`, and nothing else. */
const SOURCE = 'espn';
const ADDRESS = 'https://site.api.espn.com';
const LARGEST = 5_000_000;

async function get(path: string): Promise<unknown> {
  const response = await fetch(`${process.env.MATCH_FEED ?? ADDRESS}${path}`, { cache: 'no-store', signal: AbortSignal.timeout(20_000) });
  const text = response.ok ? await response.text() : '';
  if (!text || text.length > LARGEST) throw new Error(`answered ${response.status}`);
  return JSON.parse(text);
}

async function read() {
  const team = `/apis/site/v2/sports/soccer/all/teams/${TEAM}/schedule`;
  const [coming, played, table] = await Promise.allSettled([get(`${team}?fixture=true`), get(team), get('/apis/v2/sports/soccer/tur.1/standings')]);
  for (const answer of [coming, played, table]) if (answer.status === 'rejected') console.error('No football from ESPN:', answer.reason);
  return {
    matches: coming.status === 'fulfilled' && played.status === 'fulfilled' ? readMatches(coming.value, played.value) : null,
    table: table.status === 'fulfilled' ? readTable(table.value) : null, // without one the last table stays
  };
}

export const factsOf = (from: object) => Object.fromEntries(FACTS.map((name) => [name, (from as Facts)[name] ?? null])) as Facts;

/** A match as the source gives it. A friendly stays hidden until the board shows it (D2). */
export const newMatch = (payload: Payload, sport: Sport, facts: Facts) =>
  payload.create({ collection: 'matches', data: { sport, ...facts, title: matchTitle(facts), corrected: [], hidden: facts.competition === FRIENDLY } });

export const doubtTitle = (facts: Facts) => `Bu maç listede var mı? ${matchName(facts)}`;

/** The matches this source does not know yet. */
export async function freeMatches(payload: Payload, source: string) {
  const { rows } = await payload.db.drizzle.execute(sql`SELECT id FROM matches m WHERE NOT EXISTS (SELECT 1 FROM match_sources s WHERE s.match_id = m.id AND s.source = ${source})`);
  if (!rows.length) return [];
  const { docs } = await payload.find({ collection: 'matches', where: { id: { in: rows.map(({ id }) => id as number) } }, depth: 0, pagination: false });
  return docs.map((one) => ({ ...factsOf(one), id: one.id, sport: one.sport }));
}

async function store(payload: Payload, { externalId, ...facts }: Found, now: string) {
  const sport = 'football';
  const { docs: [known] } = await payload.find({ collection: 'match-sources', where: { and: [{ source: { equals: SOURCE } }, { externalId: { equals: externalId } }] }, depth: 0, limit: 1 });
  const data = facts as unknown as Record<string, unknown>;
  if (!known) {
    const hit = pair(facts, sport, await freeMatches(payload, SOURCE));
    if (hit && 'doubt' in hit) {
      await payload.create({ collection: 'match-sources', data: { source: SOURCE, externalId, data, seenAt: now } });
      return addTask(payload, { title: doubtTitle(facts), link: '/maclar', dueOn: facts.kickoff });
    }
    const match = hit ? hit.match : (await newMatch(payload, sport, facts)).id;
    await payload.create({ collection: 'match-sources', data: { source: SOURCE, externalId, match, data, seenAt: now } });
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
async function missing(payload: Payload, found: Found[], now: string) {
  const { docs } = await payload.find({ collection: 'match-sources', where: { and: [{ source: { equals: SOURCE } }, { missing: { not_equals: true } }, { externalId: { not_in: found.map(({ externalId }) => externalId) } }, { 'match.state': { equals: 'scheduled' } }, { 'match.kickoff': { greater_than: now } }] }, depth: 1, pagination: false });
  for (const { id, match } of docs) {
    if (!match || typeof match !== 'object') continue;
    await payload.update({ collection: 'match-sources', id, data: { missing: true } });
    if (!match.hidden) await addTask(payload, { title: `Maç kaynakta artık yok: ${matchName(match as Facts)}`, link: `/maclar/${match.id}`, dueOn: match.kickoff });
  }
}

/** Called every hour, asks the source about every four hours. With `soon` someone asked for it, at most every five minutes. Says whether new data came in. */
export async function takeInMatches(payload: Payload, soon = false): Promise<'done' | 'failed' | 'not-yet'> {
  const db = payload.db.drizzle;
  // Taken by one round only, also when two run at the same time.
  const { rows } = await db.execute(sql`UPDATE match_source SET checked_at = now() WHERE active AND (checked_at IS NULL OR checked_at < now() - ${soon ? '5 minutes' : '3 hours 30 minutes'}::interval) RETURNING id`);
  if (!rows.length) return 'not-yet';
  const { matches, table } = await read();
  if (table) await db.execute(sql`UPDATE match_source SET standings = ${JSON.stringify(table)}::jsonb, standings_at = now()`);
  if (!matches) return 'failed';
  const now = new Date().toISOString();
  for (const match of matches) await store(payload, match, now);
  await missing(payload, matches, now);
  await db.execute(sql`UPDATE match_source SET succeeded_at = now()`);
  return 'done';
}
