import { dayInBelgium } from '@/shared/members/status';
import { checked, type Found, type Json, list, object, refuse, text, whole } from './answer';
import { type MatchState, momentOf, US } from './labels';

// Turns an answer of the EuroLeague into our own form, by the same rules as football.

export const TEAM_CODE = 'ULK';

/** A season is named after the year in which it starts, and the new one is planned from July. */
export const seasonOf = (now: Date) => `E${now.getUTCFullYear() - (now.getUTCMonth() < 6 ? 1 : 0)}`;

/** The feed puts sponsors in the names, and they change every year. The code of a club stays. */
const CLUBS: Record<string, string> = {
  [TEAM_CODE]: US, ASV: 'ASVEL', BAR: 'Barcelona', BAS: 'Baskonia', BES: 'Beşiktaş', DUB: 'Dubai Basketball', HTA: 'Hapoel Tel Aviv', IST: 'Anadolu Efes', MAD: 'Real Madrid', MCO: 'Monaco', MIL: 'Olimpia Milano',
  MUN: 'Bayern München', OLY: 'Olympiakos', PAM: 'Valencia', PAN: 'Panathinaikos', PAR: 'Partizan', PRS: 'Paris Basketball', RED: 'Crvena Zvezda', TEL: 'Maccabi Tel Aviv', VIR: 'Virtus Bologna', ZAL: 'Žalgiris Kaunas',
};
const VENUES: Record<string, string> = { 'ULKER SPORTS AND EVENT HALL': 'Ülker Spor ve Etkinlik Salonu', 'TURKCELL BASKETBALL DEVELOPMENT CENTER': 'Turkcell Basketbol Gelişim Merkezi', 'ZALGIRIO ARENA': 'Žalgirio Arena' };
/** The feed shouts: "PALAU BLAUGRANA". Short words such as BMW are abbreviations. */
const calm = (venue: string) => VENUES[venue] ?? (venue === venue.toUpperCase() ? venue.replace(/\p{L}{4,}/gu, (word) => word[0] + word.slice(1).toLowerCase()).replace(/\b(AND|OF|THE)\b/g, (word) => word.toLowerCase()) : venue);

function stateOf(game: Json): MatchState {
  const name = typeof game.gameStatus === 'string' ? game.gameStatus : '';
  if (/postpon|suspend/i.test(name)) return 'postponed';
  if (/cancel/i.test(name)) return 'cancelled';
  return typeof game.played === 'boolean' ? (game.played ? 'played' : 'scheduled') : refuse('played');
}

function game(value: unknown): Found {
  const one = object(value, 'game');
  const [id, moment] = [text(one.identifier, 'id'), Date.parse(text(one.utcDate, 'date'))];
  if (!/^E\d{4}_\d{1,6}$/.test(id) || Number.isNaN(moment)) refuse('id or date');
  const [home, away] = [object(one.local, 'home'), object(one.road, 'away')];
  const clubs = [home, away].map((side) => object(side.club, 'club'));
  const codes = clubs.map((club) => text(club.code, 'code'));
  if (!codes.includes(TEAM_CODE)) refuse('teams');
  const [homeName, awayName] = clubs.map((club, i) => CLUBS[codes[i]] ?? text(club.name, 'name'));
  const state = stateOf(one);
  const timeKnown = one.confirmedHour !== false && one.confirmedDate !== false;
  const kickoff = new Date(moment).toISOString();
  const venue = one.venue && object(one.venue, 'venue').name;
  return {
    externalId: id, state, timeKnown, kickoff: timeKnown ? kickoff : momentOf(dayInBelgium(kickoff), ''),
    home: homeName, away: awayName, competition: 'EuroLeague', venue: typeof venue === 'string' && venue.trim() ? calm(venue.trim()).slice(0, 200) : null,
    homeScore: state === 'played' ? whole(home.score, 'score') : null, awayScore: state === 'played' ? whole(away.score, 'score') : null,
  };
}

/** Empty in summer, until the next season is planned. */
export const readGames = (answer: unknown) => checked('the EuroLeague', () => [...new Map(list(object(answer, 'answer').data, 'games').map(game).map((one) => [one.externalId, one])).values()]);
