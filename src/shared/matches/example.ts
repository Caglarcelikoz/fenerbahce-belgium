// Invented matches, written the way the source writes them. For tests and the browser tests; the real source is never asked there.

type Given = { id: string; date: string; home?: string; away?: string; league?: [slug: string, name: string]; status?: string; score?: [number, number]; timeValid?: boolean; venue?: string };
const TYPES: Record<string, { state: string; completed: boolean }> = { STATUS_SCHEDULED: { state: 'pre', completed: false }, STATUS_FULL_TIME: { state: 'post', completed: true }, STATUS_POSTPONED: { state: 'post', completed: false }, STATUS_CANCELED: { state: 'post', completed: false } };
const idOf = (team: string) => (team === 'Fenerbahce' ? '436' : String([...team].reduce((sum, letter) => sum * 31 + letter.charCodeAt(0), 7) % 1_000_000));

export const exampleMatch = ({ id, date, home = 'Fenerbahce', away = 'Ornekspor', league = ['tur.1', 'Turkish Super Lig'], status = 'STATUS_SCHEDULED', score, timeValid = true, venue }: Given) => ({
  id, date, timeValid, league: { slug: league[0], name: league[1] },
  competitions: [{
    status: { type: { name: status, ...TYPES[status] } }, ...(venue && { venue: { fullName: venue } }),
    competitors: [[home, 'home'], [away, 'away']].map(([team, homeAway], i) => ({ homeAway, team: { id: idOf(team), displayName: team }, ...(score && { score: { value: score[i], displayValue: String(score[i]) } }) })),
  }],
});

const TEAMS = ['Ornekspor', 'Fenerbahce', 'Denemespor', 'Hayalispor', 'Uydurmaspor', 'Besiktas', 'Mavi SK', 'Yesil SK', 'Kirmizi SK', 'Beyaz SK'];
export const exampleTable = (points = 40, played = 16) => ({
  children: [{ standings: { entries: TEAMS.map((team, i) => ({ team: { id: idOf(team), displayName: team }, stats: Object.entries({ rank: i + 1, gamesPlayed: played, pointDifferential: 12 - 3 * i, points: points - 3 * i }).map(([name, value]) => ({ name, value })) })) } }],
});

type Game = { id: string; date: string; home?: [code: string, name: string]; away?: [code: string, name: string]; score?: [number, number]; gameStatus?: string; confirmedHour?: boolean; venue?: string };
const OURS: [string, string] = ['ULK', 'Fenerbahce Example Sponsor Istanbul'];

/** The same for basketball. Before a game both scores are 0. */
export const exampleGame = ({ id, date, home = OURS, away = ['XYZ', 'Example Basket'], score, gameStatus = 'Confirmed', confirmedHour = true, venue = 'EXAMPLE ARENA' }: Game) => {
  const side = ([code, name]: [string, string], points = 0) => ({ club: { code, name }, score: points });
  return { identifier: id, utcDate: date, confirmedDate: true, confirmedHour, played: !!score, gameStatus, local: side(home, score?.[0]), road: side(away, score?.[1]), venue: { name: venue } };
};
