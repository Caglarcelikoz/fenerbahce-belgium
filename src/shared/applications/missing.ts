import type { Application } from '@/payload-types';
import { dayInBelgium } from '@/shared/members/status';
import { type Problems, readApplication } from './read';

// What the board can ask an applicant to send again.

export const MISSING = {
  portrait: 'Fotoğraf', copy: 'Kimlik fotokopisi', number: 'Kimlik numarası', name: 'Ad ve soyad', birthDate: 'Doğum tarihi', phone: 'Telefon', email: 'E-posta', address: 'Adres', occupation: 'Meslek',
} as const;
export type Missing = keyof typeof MISSING;
export const isMissing = (name: string): name is Missing => Object.hasOwn(MISSING, name);

/** The application holds what was asked as a list that only our own code writes. */
export const askedOf = ({ missing }: Pick<Application, 'missing'>) => (Array.isArray(missing) ? missing.filter((name): name is Missing => typeof name === 'string' && isMissing(name)) : []);

/** An existing member who opens an account also gives these. */
export type Asked = Missing | 'gender' | 'privacy';

const FIELDS: Record<Asked, string[]> = {
  portrait: ['portrait'], copy: ['copy'], number: ['belgian-number', 'tc-number'], name: ['firstName', 'lastName'], birthDate: ['birthDate'], phone: ['phone'], email: ['email'],
  address: ['country', 'address', 'postalCode', 'city', 'province'], occupation: ['occupation'], gender: ['gender'], privacy: ['privacy'],
};
export const fieldsOf = (asked: Asked[]) => asked.flatMap((name) => FIELDS[name]);

type Known = { country: string } & Partial<Pick<Application, 'firstName' | 'lastName' | 'birthDate' | 'gender' | 'phone' | 'email' | 'province' | 'address' | 'postalCode' | 'city' | 'occupation'>>;

/** Checks only what was asked, with the rules of the form itself. The rest comes from what we already have. */
export function readMissing(typed: (name: string) => string, asked: Asked[], known: Known, today: string) {
  const fields = fieldsOf(asked);
  const old = { ...known, birthDate: known.birthDate && dayInBelgium(known.birthDate) } as Record<string, string | null | undefined>;
  const { problems: all, data, numbers } = readApplication((name) => (fields.includes(name) ? typed(name) : (old[name] ?? '')), [], today);
  const problems: Problems = Object.fromEntries(Object.entries(all).filter(([name]) => fields.includes(name)));
  return { problems, data: Object.fromEntries(Object.entries(data).filter(([name]) => fields.includes(name))) as Partial<Omit<typeof data, 'references'>>, numbers };
}
