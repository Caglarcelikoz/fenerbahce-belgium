import { type Language, LOCALES, MAIN } from '@/shared/languages/languages';
import { dayInBelgium } from '@/shared/members/status';

export const SPORTS = { football: 'Futbol', basketball: 'Basketbol', volleyball: 'Voleybol', other: 'Diğer' } as const;
export type Sport = keyof typeof SPORTS;
export const MATCH_STATES = { scheduled: 'Oynanacak', played: 'Oynandı', postponed: 'Ertelendi', cancelled: 'İptal' } as const;
export type MatchState = keyof typeof MATCH_STATES;

/** What a source can tell about a match, and what the board can correct. */
export type Facts = { kickoff: string; timeKnown: boolean; home: string; away: string; competition: string; venue: string | null; homeScore: number | null; awayScore: number | null; state: MatchState };
export const FACTS = ['kickoff', 'timeKnown', 'home', 'away', 'competition', 'venue', 'homeScore', 'awayScore', 'state'] as const satisfies (keyof Facts)[];

/** Where matches come from by themselves, and for which sport. */
export const SOURCES = { espn: { label: 'ESPN', sport: 'football' }, euroleague: { label: 'EuroLeague', sport: 'basketball' } } as const satisfies Record<string, { label: string; sport: Sport }>;
export type Source = keyof typeof SOURCES;

export const US = 'Fenerbahçe';
export const FRIENDLY = 'Hazırlık maçı';

/** Names that differ between languages. Anything else stays as it is written. */
const COMPETITIONS: Record<string, Partial<Record<Language, string>>> = {
  'Şampiyonlar Ligi': { nl: 'Champions League', fr: 'Ligue des champions', en: 'Champions League' },
  'Şampiyonlar Ligi elemeleri': { nl: 'Voorrondes Champions League', fr: 'Qualifications Ligue des champions', en: 'Champions League qualifying' },
  'Avrupa Ligi': { nl: 'Europa League', fr: 'Ligue Europa', en: 'Europa League' },
  'Avrupa Ligi elemeleri': { nl: 'Voorrondes Europa League', fr: 'Qualifications Ligue Europa', en: 'Europa League qualifying' },
  'Konferans Ligi': { nl: 'Conference League', fr: 'Ligue Conférence', en: 'Conference League' },
  'Konferans Ligi elemeleri': { nl: 'Voorrondes Conference League', fr: 'Qualifications Ligue Conférence', en: 'Conference League qualifying' },
  'Türkiye Kupası': { nl: 'Turkse beker', fr: 'Coupe de Turquie', en: 'Turkish Cup' },
  [FRIENDLY]: { nl: 'Oefenwedstrijd', fr: 'Match amical', en: 'Friendly' },
};
export const competitionIn = (name: string, language: Language) => COMPETITIONS[name]?.[language] ?? name;

const clock = new Intl.DateTimeFormat('tr-TR', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Brussels' });
const UNKNOWN: Record<Language, string> = { tr: 'saat belli değil', nl: 'uur nog niet bekend', fr: 'heure encore inconnue', en: 'time not known yet' };
export const timeInBelgium = (moment: string) => clock.format(new Date(moment));

/** The moment of this day and time on a Belgian clock. Without a time: noon, which is the same day everywhere near. */
export function momentOf(day: string, time: string) {
  const asked = Date.parse(`${day}T${time || '12:00'}:00Z`);
  const offset = (moment: number) => Date.parse(`${dayInBelgium(new Date(moment))}T${timeInBelgium(new Date(moment).toISOString())}:00Z`) - moment;
  // The second look is for the nights in which the clock changes.
  return new Date(asked - offset(asked - offset(asked))).toISOString();
}

type Names = Pick<Facts, 'home' | 'away'>;
export const matchName = ({ home, away }: Names) => `${home} - ${away}`;
export function matchTime({ kickoff, timeKnown }: Pick<Facts, 'kickoff' | 'timeKnown'>, language: Language = MAIN) {
  const day = new Intl.DateTimeFormat(LOCALES[language], { day: 'numeric', month: 'long', year: 'numeric', weekday: 'long', timeZone: 'Europe/Brussels' });
  return `${day.format(new Date(kickoff))}, ${timeKnown ? timeInBelgium(kickoff) : UNKNOWN[language]}`;
}
/** How a match is recognised in a list of the CMS. */
export const matchTitle = (match: Names & Pick<Facts, 'kickoff'>) => `${matchName(match)} · ${dayInBelgium(match.kickoff).split('-').reverse().join('.')}`;

export const MATCHES_SILENT = 'Maçlar 48 saatten uzun süredir güncellenemiyor. Eski bilgiler sitede kalır.';

/** How the task about another time begins. Its match shows a text to send. */
export const TIME_CHANGED = 'Maç saati değişti';
