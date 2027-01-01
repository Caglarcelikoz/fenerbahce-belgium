import { afterEach, expect, it, vi } from 'vitest';
import { europeanCup, readEuropean, readMatches, readTable } from './espn';
import { exampleMatch, exampleTable } from './example';

const refused = vi.spyOn(console, 'error').mockImplementation(() => {});
afterEach(() => refused.mockClear());

const events = (...list: unknown[]) => ({ events: list });

it('turns matches into our own form, with Turkish letters', () => {
  const coming = events(exampleMatch({ id: '1', date: '2027-02-06T17:00Z', home: 'Besiktas', away: 'Fenerbahce', venue: 'Samsun 19 Mayis Stadium' }));
  const played = events(exampleMatch({ id: '2', date: '2026-12-09T20:00Z', league: ['uefa.champions', 'UEFA Champions League'], status: 'STATUS_FULL_TIME', score: [2, 0] }));
  expect(readMatches(coming, played)).toEqual([
    { externalId: '1', kickoff: '2027-02-06T17:00:00.000Z', timeKnown: true, home: 'Beşiktaş', away: 'Fenerbahçe', competition: 'Süper Lig', venue: 'Samsun 19 Mayıs Stadyumu', homeScore: null, awayScore: null, state: 'scheduled' },
    { externalId: '2', kickoff: '2026-12-09T20:00:00.000Z', timeKnown: true, home: 'Fenerbahçe', away: 'Ornekspor', competition: 'Şampiyonlar Ligi', venue: null, homeScore: 2, awayScore: 0, state: 'played' },
  ]);
});

it('keeps only the day when the hour is not decided, and the name of a competition it does not know', () => {
  const [match] = readMatches(events(exampleMatch({ id: '1', date: '2027-05-09T18:00Z', timeValid: false, league: ['x.1', 'Example Cup'] })))!;
  expect(match).toMatchObject({ kickoff: '2027-05-09T10:00:00.000Z', timeKnown: false, competition: 'Example Cup' });
});

it.each([['STATUS_POSTPONED', 'postponed'], ['STATUS_CANCELED', 'cancelled']])('reads %s', (status, state) => {
  expect(readMatches(events(exampleMatch({ id: '1', date: '2027-02-06T17:00Z', status })))![0]).toMatchObject({ state, homeScore: null });
});

it('has each match once, as the last answer says', () => {
  const found = readMatches(events(exampleMatch({ id: '1', date: '2027-02-06T17:00Z' })), events(exampleMatch({ id: '1', date: '2027-02-06T17:00Z', status: 'STATUS_FULL_TIME', score: [1, 1] })));
  expect(found).toHaveLength(1);
  expect(found![0].state).toBe('played');
});

const good = exampleMatch({ id: '1', date: '2027-02-06T17:00Z' });
it.each([
  ['nothing', null], ['a page', '<html>'], ['no list', {}], ['an empty list', events()],
  ['a match without a day', events(good, { ...good, date: 'soon' })],
  ['a strange id', events(good, { ...good, id: '1 OR 1' })],
  ['a match of others', events(good, exampleMatch({ id: '2', date: '2027-02-06T17:00Z', home: 'Mavi SK' }))],
  ['a played match without a score', events(good, exampleMatch({ id: '2', date: '2027-01-06T17:00Z', status: 'STATUS_FULL_TIME' }))],
  ['an unknown end', events(good, { ...good, competitions: [{ ...good.competitions[0], status: { type: { name: 'STATUS_NEW', state: 'post', completed: false } } }] })],
])('refuses the whole answer with %s', (_, answer) => {
  expect(readMatches(answer)).toBeNull();
  expect(refused).toHaveBeenCalledOnce();
});

it('reads the table and knows our own row', () => {
  const table = readTable(exampleTable())!;
  expect(table).toHaveLength(10);
  expect(table.filter(({ own }) => own)).toEqual([{ rank: 2, team: 'Fenerbahçe', played: 16, difference: 9, points: 37, own: true }]);
});

it('refuses half a table', () => {
  const table = exampleTable();
  table.children[0].standings.entries.splice(4);
  expect(readTable(table)).toBeNull();
  expect(readTable({ children: [] })).toBeNull();
});

it.each([['uefa.champions', 'Şampiyonlar Ligi'], ['uefa.europa', 'Avrupa Ligi'], ['uefa.europa.conf', 'Konferans Ligi']])('finds the table of %s when we play there', (slug, competition) => {
  const found = readMatches(events(
    exampleMatch({ id: '1', date: '2026-08-05T17:00Z', league: ['uefa.champions_qual', 'Qualifying'], status: 'STATUS_FULL_TIME', score: [0, 1] }),
    exampleMatch({ id: '2', date: '2026-09-10T17:00Z', league: [slug, 'Europe'], status: 'STATUS_FULL_TIME', score: [1, 1] }),
    exampleMatch({ id: '3', date: '2027-02-10T17:00Z' }),
  ))!;
  expect(europeanCup(found)).toEqual({ competition, league: slug });
  expect(readEuropean(exampleTable(3, 1), competition, found)).toMatchObject({ competition, rows: { length: 10 } });
  expect(readEuropean(exampleTable(12, 8), competition, found)).toBeNull(); // still the one of last season
});

it('knows a season without a European table', () => {
  expect(europeanCup(readMatches(events(exampleMatch({ id: '1', date: '2026-08-05T17:00Z', league: ['uefa.europa_qual', 'Qualifying'] })))!)).toBeNull();
});
