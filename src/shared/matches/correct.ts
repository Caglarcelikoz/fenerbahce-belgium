import { plain } from '@/shared/members/names';
import { dayInBelgium } from '@/shared/members/status';
import { type Facts, MATCH_STATES, type MatchState, momentOf, type Sport, SPORTS, timeInBelgium } from './labels';
import { differing } from './pair';

// What the board fills in about a match. The form and the server use the same rules.

export type Typed = Record<'day' | 'time' | 'home' | 'away' | 'competition' | 'venue' | 'state' | 'homeScore' | 'awayScore', string>;

const isDay = (day: string) => /^20\d\d-\d\d-\d\d$/.test(day) && !Number.isNaN(Date.parse(day)) && new Date(day).toISOString().startsWith(day);
const SCORE = /^\d{1,3}$/;

export const typedFrom = (facts: Facts): Typed => ({
  day: dayInBelgium(facts.kickoff), time: facts.timeKnown ? timeInBelgium(facts.kickoff) : '', home: facts.home, away: facts.away, competition: facts.competition,
  venue: facts.venue ?? '', state: facts.state, homeScore: String(facts.homeScore ?? ''), awayScore: String(facts.awayScore ?? ''),
});

export function readMatch(typed: (name: keyof Typed) => string): { problems: Record<string, string>; facts: Facts } {
  const problems: Record<string, string> = {};
  const [day, time, state] = [typed('day'), typed('time'), typed('state') as MatchState];
  const timeKnown = /^([01]\d|2[0-3]):[0-5]\d$/.test(time);
  if (!isDay(day)) problems.day = 'Maçın gününü seç.';
  if (time && !timeKnown) problems.time = 'Saati 20:45 gibi yaz.';
  for (const name of ['home', 'away', 'competition'] as const) if (!typed(name)) problems[name] = 'Bu alanı doldur.';
  if (!problems.home && !problems.away && !['home', 'away'].some((name) => plain(typed(name as 'home')).includes('fenerbahce'))) problems.home = 'Takımlardan biri Fenerbahçe olmalı.';
  if (!Object.hasOwn(MATCH_STATES, state)) problems.state = 'Bir durum seç.';
  for (const name of ['homeScore', 'awayScore'] as const) {
    if (state === 'played' ? !SCORE.test(typed(name)) : typed(name)) problems[name] = state === 'played' ? 'Skoru sayı olarak yaz.' : 'Skor yalnızca oynanan bir maçta olur.';
  }
  const score = (name: 'homeScore' | 'awayScore') => (state === 'played' && SCORE.test(typed(name)) ? Number(typed(name)) : null);
  return {
    problems,
    facts: {
      kickoff: momentOf(isDay(day) ? day : '2000-01-01', timeKnown ? time : ''), timeKnown, home: typed('home').slice(0, 100), away: typed('away').slice(0, 100), competition: typed('competition').slice(0, 100),
      venue: typed('venue').slice(0, 200) || null, homeScore: score('homeScore'), awayScore: score('awayScore'), state,
    },
  };
}

/**
 * Only what was changed in the form counts, so a time that came in while the form was open does not turn into a correction.
 * `source` is what the source says; without one nothing is a correction. Back to the value of the source ends the correction.
 */
export function corrections({ first, now, present, source }: { first: Facts; now: Facts; present: Facts; source: Facts | null }) {
  const facts = { ...present, ...Object.fromEntries(differing(first, now).map((name) => [name, now[name]])) } as Facts;
  return { facts, corrected: source ? differing(facts, source).filter((name) => name !== 'venue' || facts.venue) : [] };
}

export const isSport = (value: string): value is Sport => Object.hasOwn(SPORTS, value);
