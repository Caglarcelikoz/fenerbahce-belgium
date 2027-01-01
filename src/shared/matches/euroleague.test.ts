import { afterEach, expect, it, vi } from 'vitest';
import { readGames, seasonOf } from './euroleague';
import { exampleGame } from './example';

const refused = vi.spyOn(console, 'error').mockImplementation(() => {});
afterEach(() => refused.mockClear());

const good = exampleGame({ id: 'E2026_1', date: '2027-01-21T17:45:00Z' });

it('leaves sponsors out of the names and calms the places', () => {
  const found = readGames({ data: [
    exampleGame({ id: 'E2026_2', date: '2026-12-22T17:00:00Z', home: ['BES', 'Besiktas Sponsor Istanbul'], away: ['ULK', 'Fenerbahce Other Istanbul'], score: [71, 90], venue: 'BMW PARK' }),
    exampleGame({ id: 'E2026_3', date: '2027-01-21T17:45:00Z', venue: 'ULKER SPORTS AND EVENT HALL' }),
  ] });
  expect(found).toEqual([
    { externalId: 'E2026_2', kickoff: '2026-12-22T17:00:00.000Z', timeKnown: true, home: 'Beşiktaş', away: 'Fenerbahçe', competition: 'EuroLeague', venue: 'BMW Park', homeScore: 71, awayScore: 90, state: 'played' },
    { externalId: 'E2026_3', kickoff: '2027-01-21T17:45:00.000Z', timeKnown: true, home: 'Fenerbahçe', away: 'Example Basket', competition: 'EuroLeague', venue: 'Ülker Spor ve Etkinlik Salonu', homeScore: null, awayScore: null, state: 'scheduled' },
  ]);
});

it('keeps only the day without a confirmed hour, and knows a postponed game', () => {
  expect(readGames({ data: [{ ...good, confirmedHour: false }] })![0]).toMatchObject({ timeKnown: false, kickoff: '2027-01-21T11:00:00.000Z' });
  expect(readGames({ data: [{ ...good, gameStatus: 'Postponed' }] })![0].state).toBe('postponed');
});

it('accepts that a season is not planned yet', () => {
  expect(readGames({ data: [], total: 0 })).toEqual([]);
  expect(refused).not.toHaveBeenCalled();
});

it.each([['nothing', null], ['no list', {}], ['a strange id', { data: [good, { ...good, identifier: 'x' }] }], ['no day', { data: [good, { ...good, utcDate: 'soon' }] }], ['a game of others', { data: [good, { ...good, local: good.road }] }], ['no answer whether it was played', { data: [good, { ...good, played: null }] }]])('refuses the whole answer with %s', (_, answer) => {
  expect(readGames(answer)).toBeNull();
  expect(refused).toHaveBeenCalledOnce();
});

it.each([['2026-09-25', 'E2026'], ['2027-01-01', 'E2026'], ['2027-06-30', 'E2026'], ['2027-07-01', 'E2027']])('on %s it is season %s', (day, season) => expect(seasonOf(new Date(day))).toBe(season));
