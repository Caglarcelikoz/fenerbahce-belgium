import 'server-only';
import config from '@payload-config';
import { getPayload, type Payload, type Where } from 'payload';
import type { EuropeanTable, TableRow } from '@/shared/matches/espn';
import type { Facts, Sport } from '@/shared/matches/labels';
import { factsOf } from '@/shared/matches/take-in';
import { timely } from '@/site/content';

export type ShownMatch = Facts & { id: number; sport: Sport };

const OVER = 3 * 3_600_000;
const RESULTS = 8;

/** What is coming, the last results, and the tables. Hidden matches never get here. Each sport that has a match can be chosen. */
export const matches = timely('matches', async (sport: Sport | '') => {
  const payload = await getPayload({ config });
  const border = new Date(Date.now() - OVER).toISOString();
  const shown: Where[] = [{ hidden: { not_equals: true } }, ...(sport ? [{ sport: { equals: sport } }] : [])];
  const find = async (where: Where, sort: string, limit: number) => (await payload.find({ collection: 'matches', where: { and: [...shown, where] }, sort, limit, depth: 0, pagination: false })).docs.map((doc): ShownMatch => ({ ...factsOf(doc), id: doc.id, sport: doc.sport }));
  const [coming, results, { docs: all }, source] = await Promise.all([
    find({ and: [{ state: { not_equals: 'played' } }, { kickoff: { greater_than_equal: border } }] }, 'kickoff', 60),
    find({ state: { equals: 'played' } }, '-kickoff', RESULTS),
    payload.find({ collection: 'matches', where: { hidden: { not_equals: true } }, depth: 0, pagination: false, select: { sport: true } }),
    payload.findGlobal({ slug: 'match-source', depth: 0 }),
  ]);
  return {
    coming, results, sports: [...new Set(all.map((one) => one.sport))],
    table: source.active && source.standings && source.standingsAt ? { rows: source.standings as unknown as TableRow[], at: source.standingsAt } : null,
    europe: source.active && source.europe && source.europeAt ? { ...(source.europe as unknown as EuropeanTable), at: source.europeAt } : null,
  };
});

/** One match, for the news about it. */
export async function shownMatch(payload: Payload, id: unknown): Promise<ShownMatch | null> {
  const match = typeof id === 'number' ? await payload.findByID({ collection: 'matches', id, depth: 0, disableErrors: true }) : null;
  return match && !match.hidden ? { ...factsOf(match), id: match.id, sport: match.sport } : null;
}
