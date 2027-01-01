import { dayInBelgium } from '@/shared/members/status';
import { checked, type Found, type Json, list, object, refuse, text, whole } from './answer';
import { type Facts, FRIENDLY, type MatchState, momentOf, US } from './labels';

// Turns an answer of ESPN into our own form. Anything unexpected refuses the answer as a whole, so half a list never gets in.

export const TEAM = '436';
/** The stages in which all clubs are in one table. The one Fenerbahçe plays in differs from year to year. */
const EUROPE: Record<string, string> = { 'Şampiyonlar Ligi': 'uefa.champions', 'Avrupa Ligi': 'uefa.europa', 'Konferans Ligi': 'uefa.europa.conf' };
export type EuropeanTable = { competition: string; rows: TableRow[] };
export type TableRow = { rank: number; team: string; played: number; difference: number; points: number; own: boolean };

/** ESPN writes without Turkish letters, and sometimes an old name. */
const NAMES: Record<string, string> = {
  'Internazionale': 'Inter', 'Bayern Munich': 'Bayern München', 'Bodo/Glimt': 'Bodø/Glimt',
  'Besiktas': 'Beşiktaş', 'Caykur Rizespor': 'Çaykur Rizespor', 'Erzurum BB': 'Erzurumspor', 'Eyupspor': 'Eyüpspor', 'Fatih Karagumruk': 'Fatih Karagümrük', 'Genclerbirligi': 'Gençlerbirliği', 'Goztepe': 'Göztepe',
  'Istanbul Basaksehir': 'Başakşehir', 'Kasimpasa': 'Kasımpaşa', 'Umraniyespor': 'Ümraniyespor', 'Bodrumspor': 'Bodrum FK', 'FC Admira Wacker Modling': 'Admira Wacker Mödling', 'Pogon Szczecin': 'Pogoń Szczecin', 'Gornik Zabrze': 'Górnik Zabrze',
  'Recep Tayyip Erdogan Stadium': 'Recep Tayyip Erdoğan Stadyumu', 'Basaksehir Fatih Terim Stadium': 'Başakşehir Fatih Terim Stadyumu', 'Samsun 19 Mayis Stadium': 'Samsun 19 Mayıs Stadyumu', 'Şükrü Saracoğlu Stadium': 'Şükrü Saracoğlu Stadyumu',
  'Medas Konya Büyüksehir Stadyumu': 'Medaş Konya Büyükşehir Stadyumu', 'Diyarbakir Stadyumu': 'Diyarbakır Stadyumu', 'Eryaman Stadium': 'Eryaman Stadyumu',
  'Çorum Sehir Stadyumu': 'Çorum Şehir Stadyumu', 'Yildiz Entegre Kocaeli Stadyumu': 'Yıldız Entegre Kocaeli Stadyumu', 'Estadio Caykur Didi': 'Çaykur Didi Stadyumu', 'Esenyurt Necmi Kadioglu Stadi': 'Esenyurt Necmi Kadıoğlu Stadyumu',
  'Kirbiyik Holding Stadyumu': 'Kırbıyık Holding Stadyumu', 'Göztepe Gürsel Aksel Stadi': 'Göztepe Gürsel Aksel Stadyumu', 'Erzurum Kazim Karabekir': 'Erzurum Kâzım Karabekir Stadyumu', 'Gaziantep Stadium': 'Gaziantep Stadyumu',
};
const COMPETITIONS: Record<string, string> = {
  'tur.1': 'Süper Lig', 'tur.super_cup': 'Süper Kupa', 'tur.cup': 'Türkiye Kupası', 'club.friendly': FRIENDLY,
  'uefa.champions': 'Şampiyonlar Ligi', 'uefa.champions_qual': 'Şampiyonlar Ligi elemeleri', 'uefa.europa': 'Avrupa Ligi', 'uefa.europa_qual': 'Avrupa Ligi elemeleri', 'uefa.europa.conf': 'Konferans Ligi', 'uefa.europa.conf_qual': 'Konferans Ligi elemeleri',
};

const named = (value: string) => NAMES[value] ?? value;
const clubName = (team: Json) => (String(team.id) === TEAM ? US : named(text(team.displayName, 'team')));

function stateOf(type: Json): MatchState {
  const name = text(type.name, 'status');
  if (/POSTPONED|SUSPENDED/.test(name)) return 'postponed';
  if (/CANCEL|ABANDON/.test(name)) return 'cancelled';
  if (type.state === 'pre' || type.state === 'in') return 'scheduled';
  return type.state === 'post' && type.completed === true ? 'played' : refuse('status');
}

function match(value: unknown): Found {
  const event = object(value, 'event');
  const [id, moment, league, game] = [text(event.id, 'id'), Date.parse(text(event.date, 'date')), object(event.league, 'league'), object(list(event.competitions, 'competitions')[0], 'competition')];
  if (!/^\d{1,20}$/.test(id) || Number.isNaN(moment)) refuse('id or date');
  const sides = list(game.competitors, 'competitors').map((side) => object(side, 'side'));
  const side = (at: string) => sides.find(({ homeAway }) => homeAway === at) ?? refuse(at);
  const [home, away] = [side('home'), side('away')];
  const teams = [home, away].map((one) => object(one.team, 'team'));
  if (sides.length !== 2 || !teams.some((team) => String(team.id) === TEAM)) refuse('teams');
  const state = stateOf(object(object(game.status, 'status').type, 'status'));
  const score = (one: Json) => (state === 'played' ? whole(object(one.score, 'score').value, 'score') : null);
  const timeKnown = event.timeValid !== false;
  const kickoff = new Date(moment).toISOString();
  const slug = typeof league.slug === 'string' ? league.slug : '';
  const venue = game.venue && object(game.venue, 'venue').fullName;
  return {
    externalId: id, state, timeKnown,
    kickoff: timeKnown ? kickoff : momentOf(dayInBelgium(kickoff), ''), // the hour it gives then means nothing
    home: clubName(teams[0]), away: clubName(teams[1]),
    competition: COMPETITIONS[slug] ?? text(league.name, 'league'),
    venue: typeof venue === 'string' && venue.trim() ? named(venue.trim()).slice(0, 200) : null,
    homeScore: score(home), awayScore: score(away),
  };
}

/** The coming and the played matches together. A season without any match is not believable. */
export const readMatches = (...answers: unknown[]) => checked('ESPN', () => {
  const found = answers.flatMap((answer) => list(object(answer, 'answer').events, 'events').map(match));
  return found.length ? [...new Map(found.map((one) => [one.externalId, one])).values()] : refuse('no matches');
});

export const readTable = (answer: unknown) => checked('ESPN', () => {
  const standings = object(object(list(object(answer, 'table').children, 'table')[0], 'table').standings, 'table');
  const rows = list(standings.entries, 'table').map((value): TableRow => {
    const entry = object(value, 'row');
    const [team, stats] = [object(entry.team, 'team'), new Map(list(entry.stats, 'stats').map((stat) => [object(stat, 'stat').name, (stat as Json).value]))];
    const number = (name: string) => whole(stats.get(name), name);
    return { rank: number('rank'), team: clubName(team), played: number('gamesPlayed'), difference: number('pointDifferential'), points: number('points'), own: String(team.id) === TEAM };
  });
  return rows.length >= 10 && rows.length <= 40 && rows.some(({ own }) => own) ? rows.sort((a, b) => a.rank - b.rank) : refuse('table');
});

/** The competition of the last European match of this season, without qualifying rounds. Null in a season without one. */
export function europeanCup(found: Facts[]) {
  const last = found.filter(({ competition }) => competition in EUROPE).sort((a, b) => b.kickoff.localeCompare(a.kickoff))[0];
  return last ? { competition: last.competition, league: EUROPE[last.competition] } : null;
}

/** Refuses a table in which we played more than we did: then it is still the one of last season. */
export function readEuropean(answer: unknown, competition: string, found: Facts[]): EuropeanTable | null {
  const rows = readTable(answer);
  const done = found.filter((one) => one.competition === competition && one.state === 'played').length;
  return rows && rows.find(({ own }) => own)!.played <= done ? { competition, rows } : null;
}
