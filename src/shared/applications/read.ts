import { looksLikeEmail } from '@/shared/form-data';
import { ASKED_NUMBERS, type NumberKind, readNumber } from '@/shared/identity/numbers';
import { GENDERS } from '@/shared/members/labels';
import { internationalPhone } from '@/shared/members/phone';
import { cityName, HOME_COUNTRY, isFormCountry, isProvince, postalCode } from '@/shared/members/places';

// What an application has to look like. The form uses it to point out mistakes at once, the server to decide. Days are written as 2026-03-15.

export const ADULT = 18;

export type Question = { id: string; kind: 'text' | 'long' | 'yes-no' | 'choice'; required: boolean; choices: string[] };

export type Problem = 'required' | 'email' | 'phone' | 'number' | 'date' | 'age' | 'postal-code' | 'contact' | 'same' | 'self' | 'one-number' | 'tick' | 'photo' | 'copy' | 'large';
export type Problems = Partial<Record<string, Problem>>;

const LONGEST: Record<string, number> = { firstName: 80, lastName: 80, address: 200, city: 100, occupation: 100, congressNumber: 40 };
const REQUIRED = ['firstName', 'lastName', 'birthDate', 'phone', 'email', 'address', 'postalCode', 'city', 'occupation'];

/** In whole years, on the birthday itself already one more. */
export const ageOn = (birthDate: string, day: string) => Number(day.slice(0, 4)) - Number(birthDate.slice(0, 4)) - (day.slice(5) < birthDate.slice(5) ? 1 : 0);

export const isBirthDate = (day: string, today: string) => {
  const moment = new Date(`${day}T12:00:00Z`);
  return /^\d{4}-\d\d-\d\d$/.test(day) && !Number.isNaN(moment.getTime()) && moment.toISOString().startsWith(day) && day <= today && ageOn(day, today) < 120;
};

type Reference = { name: string; email: string | null; phone: string | null };

type Contact = { email: string | null; phone: string | null };

/** One reference. Compares only what this person typed, so it tells nothing about who is a member (R4). */
export function readReference(typed: { name: string; contact: string }, applicant: Contact & { country: string }): { reference: Reference; problems: { name?: Problem; contact?: Problem } } {
  const [name, contact] = [typed.name.slice(0, 160), typed.contact.toLowerCase()];
  const email = contact.includes('@') && looksLikeEmail(contact) ? contact : null;
  const phone = contact.includes('@') ? null : internationalPhone(contact, applicant.country);
  const self = (!!email && email === applicant.email) || (!!phone && phone === applicant.phone);
  const problem = !contact ? 'required' : !email && !phone ? 'contact' : self ? 'self' : undefined;
  return { reference: { name, email, phone }, problems: { ...(!name && { name: 'required' as const }), ...(problem && { contact: problem }) } };
}

/** `typed` gives what was filled in, without spaces around it. The files are checked apart, because only the server can look inside. */
export function readApplication(typed: (name: string) => string, questions: Question[], today: string) {
  const problems: Problems = {};
  const wrong = (name: string, problem: Problem) => void (problems[name] ??= problem);
  const short = (name: string) => typed(name).slice(0, LONGEST[name]);

  for (const name of REQUIRED) if (!typed(name)) wrong(name, 'required');
  const birthDate = typed('birthDate');
  if (birthDate && !isBirthDate(birthDate, today)) wrong('birthDate', 'date');
  else if (birthDate && ageOn(birthDate, today) < ADULT) wrong('birthDate', 'age');

  const country = typed('country');
  const home = country === HOME_COUNTRY;
  if (!isFormCountry(country)) wrong('country', 'required');
  if (home && !isProvince(typed('province'))) wrong('province', 'required');
  const code = postalCode(typed('postalCode'), country);
  if (typed('postalCode') && !code) wrong('postalCode', 'postal-code');

  const gender = typed('gender') as keyof typeof GENDERS;
  if (!Object.hasOwn(GENDERS, gender)) wrong('gender', 'required');

  const email = typed('email').toLowerCase();
  if (email && !looksLikeEmail(email)) wrong('email', 'email');
  const phone = internationalPhone(typed('phone'), country);
  if (typed('phone') && !phone) wrong('phone', 'phone');

  const references = [0, 1].map((i): Reference => {
    const { reference, problems: found } = readReference({ name: typed(`referenceName${i}`), contact: typed(`referenceContact${i}`) }, { email, phone, country });
    if (found.name) wrong(`referenceName${i}`, found.name);
    if (found.contact) wrong(`referenceContact${i}`, found.contact);
    return reference;
  });
  const [first, second] = references.map((reference) => reference.email ?? reference.phone);
  if (first && first === second) wrong('referenceContact1', 'same');

  const numbers = (Object.keys(ASKED_NUMBERS) as NumberKind[]).flatMap((kind) => {
    if (!typed(kind)) return [];
    const number = readNumber(kind, typed(kind));
    if (!number) wrong(kind, 'number');
    return number ? [{ kind, number }] : [];
  });
  if (!typed('belgian-number') && !typed('tc-number')) wrong('belgian-number', 'one-number');

  const answers = questions.flatMap(({ id, kind, required, choices }) => {
    const name = `question-${id}`;
    const answer = typed(name).slice(0, kind === 'long' ? 2000 : 200);
    const known = kind === 'choice' ? choices : kind === 'yes-no' ? ['yes', 'no'] : null;
    if (!answer || (known && !known.includes(answer))) {
      if (required) wrong(name, 'required');
      return [];
    }
    return [{ id, answer }];
  });

  for (const tick of ['bylaws', 'privacy']) if (typed(tick) !== 'on') wrong(tick, 'tick');

  return {
    problems,
    data: {
      firstName: short('firstName'), lastName: short('lastName'), birthDate, gender,
      email, phone: phone ?? '', country, province: home ? typed('province') : null, address: short('address'), postalCode: code ?? '', city: cityName(short('city'), country),
      occupation: short('occupation'), congressNumber: short('congressNumber') || null, references,
    },
    numbers,
    answers,
  };
}

export type ApplicantFees = { standard: number | null; women: number | null; youth: number | null };

/** The lowest fee that fits. Youth is up to and including 25. */
export function feeFor(fees: ApplicantFees, { age, gender }: { age: number; gender: string }) {
  const fitting = (['standard', 'women', 'youth'] as const).filter((type) => type === 'standard' || (type === 'women' ? gender === 'female' : age <= 25));
  const known = fitting.flatMap((type) => (fees[type] === null ? [] : [{ type, amount: fees[type] }]));
  return known.sort((a, b) => a.amount - b.amount)[0] ?? null;
}
