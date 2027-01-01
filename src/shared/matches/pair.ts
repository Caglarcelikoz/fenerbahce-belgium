import { plain } from '@/shared/members/names';
import { type Facts, FACTS, type Sport } from './labels';

// Rules for a match that comes in from outside: is it one we already have, and what may it change?

const NEAR = 3 * 86_400_000;
type Known = Facts & { id: number; sport: Sport };

const same = (a: string, b: string) => plain(a).replace(/[^\p{L}\p{N}]/gu, '') === plain(b).replace(/[^\p{L}\p{N}]/gu, '');

/**
 * `free` are the matches this source does not know yet. One clear hit is linked; anything that only looks alike is for the board.
 * Almost the same day, because a match entered by hand is often moved later.
 */
export function pair(found: Facts, sport: Sport, free: Known[]): { match: number } | { doubt: number[] } | null {
  const near = free.filter((one) => one.sport === sport && Math.abs(Date.parse(one.kickoff) - Date.parse(found.kickoff)) <= NEAR);
  const clear = near.filter((one) => same(one.home, found.home) && same(one.away, found.away) && same(one.competition, found.competition));
  if (clear.length === 1) return { match: clear[0].id };
  const alike = near.filter((one) => (same(one.home, found.home) && same(one.away, found.away)) || (same(one.home, found.away) && same(one.away, found.home)));
  return alike.length ? { doubt: alike.map(({ id }) => id) } : null;
}

/** Dates are written in more than one way. */
const equal = (a: unknown, b: unknown, name: keyof Facts) => (name === 'kickoff' ? Date.parse(String(a)) === Date.parse(String(b)) : (a ?? null) === (b ?? null));

/** The names of what differs. A day and its time belong together, and so do both scores. */
export function differing(a: Facts, b: Facts): (keyof Facts)[] {
  const found = new Set<keyof Facts>(FACTS.filter((name) => !equal(a[name], b[name], name)));
  for (const group of [['kickoff', 'timeKnown'], ['homeScore', 'awayScore']] as const) if (group.some((name) => found.has(name))) for (const name of group) found.add(name);
  return FACTS.filter((name) => found.has(name));
}

/** What the source may write: everything that is new, except what the board corrected. A source that knows no place does not empty it. */
export const allowed = (found: Facts, present: Facts, corrected: string[]) => Object.fromEntries(FACTS.filter((name) => !corrected.includes(name) && !equal(found[name], present[name], name) && !(name === 'venue' && !found.venue)).map((name) => [name, found[name]])) as Partial<Facts>;

/** A time that was known and is another one now. A first time for a match without one is no change. */
export const moved = (before: Facts, after: Facts) => before.timeKnown && !equal(before.kickoff, after.kickoff, 'kickoff');
