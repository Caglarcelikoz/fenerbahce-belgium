import { inAddress } from '@/shared/news/news';
import { type Language, LOCALES, MAIN } from '@/shared/languages/languages';
import { looksLikeEmail } from '@/shared/form-data';
import type { Problems } from '@/shared/applications/read';
import { type Question, readAnswers } from '@/shared/questions/questions';

export const REGISTRATION_STATES = { registered: 'Kayıtlı', waiting: 'Yedek listede', cancelled: 'İptal' } as const;
export type RegistrationState = keyof typeof REGISTRATION_STATES;

export const MOST_PLACES = 10;
/** Family members in one go. */
export const MOST_FAMILY = 20;
/** The questions are asked for everyone, so each field also says for whom. */
export const fieldOfFamily = (member: number, field: string) => `family-${member}-${field}`;

/** The number decides, the words are for people. */
export const eventPath = (id: number, title: string) => `/etkinlik/${[id, inAddress(title)].filter(Boolean).join('-')}`;

const text = (language: Language) => new Intl.DateTimeFormat(LOCALES[language], { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Europe/Brussels' });
/** "9 Ocak 2027 Cumartesi 20:00", on a Belgian clock. */
export const eventTime = (moment: string, language: Language = MAIN) => text(language).format(new Date(moment));

type Seats = { capacity: number | null; /** People with a place. */ taken: number; /** Registrations on the waiting list. */ waiting: number };

/** Null without a limit. While people wait there is no place for someone new: the board gives it to one of them. */
export const freePlaces = ({ capacity, taken, waiting }: Seats) => (capacity === null ? null : waiting ? 0 : Math.max(0, capacity - taken));
export const fits = (seats: Seats, places: number) => places <= (freePlaces(seats) ?? Infinity);

type Moments = { startsAt: string; cancelUntil?: string | null };
/** Until when someone can cancel without the board. */
export const cancelMoment = ({ startsAt, cancelUntil }: Moments) => (cancelUntil && Date.parse(cancelUntil) < Date.parse(startsAt) ? cancelUntil : startsAt);
export const mayCancel = (event: Moments, now = Date.now()) => now < Date.parse(cancelMoment(event));

/** What someone filled in. The form uses it to point out mistakes at once, the server to decide. A member types no name or address. */
export function readRegistration(typed: (name: string) => string, { questions, perPerson, guest }: { questions: Question[]; perPerson: number; guest: boolean }) {
  const problems: Problems = {};
  const { answers, missing } = readAnswers(typed, questions);
  for (const name of missing) problems[name] = 'required';
  const places = Number(typed('places') || 1);
  if (!Number.isInteger(places) || places < 1 || places > perPerson) problems.places = 'required';
  const [name, email] = [typed('name').slice(0, 160), typed('email').toLowerCase()];
  if (guest && !name) problems.name = 'required';
  if (guest && !looksLikeEmail(email)) problems.email = email ? 'email' : 'required';
  return { problems, answers, places, name, email };
}
