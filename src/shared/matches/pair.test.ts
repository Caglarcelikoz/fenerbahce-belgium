import { describe, expect, it } from 'vitest';
import { corrections, readMatch, type Typed, typedFrom } from './correct';
import { competitionIn, type Facts, matchTime, momentOf } from './labels';
import { allowed, differing, moved, pair } from './pair';

const facts: Facts = { kickoff: '2027-02-06T17:00:00.000Z', timeKnown: true, home: 'Fenerbahçe', away: 'Beşiktaş', competition: 'Süper Lig', venue: 'Kadıköy', homeScore: null, awayScore: null, state: 'scheduled' };

describe('a match from the source', () => {
  const ours = { ...facts, id: 7, sport: 'football' } as const;
  it('is the one we have when day, teams and competition fit', () => {
    expect(pair(facts, 'football', [{ ...ours, away: 'BESIKTAS', kickoff: '2027-02-07T12:00:00.000Z' }])).toEqual({ match: 7 });
  });
  it('is for the board when it only looks alike', () => {
    expect(pair(facts, 'football', [{ ...ours, competition: 'Türkiye Kupası' }])).toEqual({ doubt: [7] });
    expect(pair(facts, 'football', [{ ...ours, home: 'Beşiktaş', away: 'Fenerbahçe' }])).toEqual({ doubt: [7] });
    expect(pair(facts, 'football', [ours, { ...ours, id: 8 }])).toEqual({ doubt: [7, 8] });
  });
  it('is new otherwise', () => {
    for (const other of [{ ...ours, away: 'Örnekspor' }, { ...ours, kickoff: '2027-02-16T17:00:00.000Z' }, { ...ours, sport: 'basketball' as const }]) expect(pair(facts, 'football', [other])).toBeNull();
  });
  it('writes what is new, but never what the board corrected, and does not empty a place', () => {
    const found = { ...facts, kickoff: '2027-02-07T17:00:00.000Z', venue: null, competition: 'Süper Kupa' };
    expect(allowed(found, facts, ['kickoff', 'timeKnown'])).toEqual({ competition: 'Süper Kupa' });
    expect(allowed({ ...facts, kickoff: '2027-02-06T17:00Z' }, facts, [])).toEqual({});
  });
  it('moved only when there was a time before', () => {
    const later = { ...facts, kickoff: '2027-02-06T19:00:00.000Z' };
    expect(moved(facts, later)).toBe(true);
    expect(moved({ ...facts, timeKnown: false }, later)).toBe(false);
    expect(moved(facts, facts)).toBe(false);
  });
});

describe('a correction', () => {
  const change = (typed: Partial<Typed>, present = facts, source: Facts | null = facts) => {
    const first = typedFrom(facts);
    const read = (given: Typed) => readMatch((name) => given[name]).facts;
    return corrections({ first: read(first), now: read({ ...first, ...typed }), present, source });
  };
  it('names what differs from the source', () => {
    expect(change({ time: '20:00' })).toMatchObject({ corrected: ['kickoff', 'timeKnown'], facts: { kickoff: '2027-02-06T19:00:00.000Z', home: 'Fenerbahçe' } });
    expect(change({ state: 'played', homeScore: '3', awayScore: '0' }).corrected).toEqual(['homeScore', 'awayScore', 'state']);
  });
  it('ends when it says the same as the source', () => {
    expect(change({ venue: 'Ankara' }, { ...facts, venue: 'İzmir' }, { ...facts, venue: 'Ankara' }).corrected).toEqual([]);
  });
  it('leaves alone what came in while the form was open', () => {
    const now = { ...facts, kickoff: '2027-02-07T17:00:00.000Z' };
    expect(change({ venue: 'Ankara' }, now, now)).toEqual({ facts: { ...now, venue: 'Ankara' }, corrected: ['venue'] });
  });
  it('does not exist for a match without a source', () => expect(change({ time: '20:00' }, facts, null).corrected).toEqual([]));
});

describe('the form', () => {
  const typed = { ...typedFrom(facts) };
  const problems = (change: Partial<Typed>) => Object.keys(readMatch((name) => ({ ...typed, ...change })[name]).problems);
  it('takes back what it shows', () => {
    const read = readMatch((name) => typed[name]);
    expect(read.problems).toEqual({});
    expect(differing(read.facts, facts)).toEqual([]);
  });
  it.each<[Partial<Typed>, string]>([[{ day: '2027-02-30' }, 'day'], [{ time: '25:00' }, 'time'], [{ away: '' }, 'away'], [{ home: 'Mavi SK' }, 'home'], [{ state: 'x' }, 'state'], [{ homeScore: '1' }, 'homeScore']])('refuses %o', (change, field) => expect(problems(change)).toContain(field));
  it('wants a score for a played match', () => expect(problems({ state: 'played' })).toEqual(['homeScore', 'awayScore']));
});

it.each([['2027-01-16', '17:00', '2027-01-16T16:00:00.000Z'], ['2027-07-16', '17:00', '2027-07-16T15:00:00.000Z'], ['2027-03-28', '01:30', '2027-03-28T00:30:00.000Z'], ['2027-03-28', '20:45', '2027-03-28T18:45:00.000Z'], ['2027-10-31', '20:45', '2027-10-31T19:45:00.000Z'], ['2027-01-16', '00:15', '2027-01-15T23:15:00.000Z']])('%s %s in Belgium', (day, time, moment) => expect(momentOf(day, time)).toBe(moment));

it('says the day and hour in Belgium, in the language that is asked', () => {
  expect(matchTime(facts)).toBe('6 Şubat 2027 Cumartesi, 18:00');
  expect(matchTime({ ...facts, timeKnown: false }, 'nl')).toBe('zaterdag 6 februari 2027, uur nog niet bekend');
  expect([competitionIn('Türkiye Kupası', 'nl'), competitionIn('Türkiye Kupası', 'tr'), competitionIn('Süper Lig', 'fr')]).toEqual(['Turkse beker', 'Türkiye Kupası', 'Süper Lig']);
});
