/** What the application form asks for. */
export const ASKED_NUMBERS = { 'belgian-number': 'Belçika kimlik no', 'tc-number': 'T.C. kimlik no' } as const;
/** The rest came with the old member list, where people also gave a passport or another card. */
export const NUMBER_KINDS = { ...ASKED_NUMBERS, 'document-number': 'Pasaport veya belge no', 'passolig-number': 'Passolig no' } as const;
export type NumberKind = keyof typeof NUMBER_KINDS;
export const isNumberKind = (value: string): value is NumberKind => Object.hasOwn(NUMBER_KINDS, value);

const digits = (typed: string) => typed.replace(/[\s.-]/g, '');

/** National register number: the last two digits check the rest. For births from 2000 on, a 2 comes before it. */
const isBelgian = (number: string) => {
  const [rest, check] = [number.slice(0, 9), Number(number.slice(9))];
  return 97 - (Number(rest) % 97) === check || 97 - (Number(`2${rest}`) % 97) === check;
};

const isTurkish = (number: string) => {
  const d = [...number].map(Number);
  const [odd, even] = [d[0] + d[2] + d[4] + d[6] + d[8], d[1] + d[3] + d[5] + d[7]];
  return d[0] !== 0 && (((odd * 7 - even) % 10) + 10) % 10 === d[9] && d.slice(0, 10).reduce((sum, digit) => sum + digit, 0) % 10 === d[10];
};

/** The eleven digits, or null when they cannot be right. Nothing checks a passport: it only has to look like a number. */
export function readNumber(kind: NumberKind, typed: string) {
  const number = digits(typed);
  if (kind === 'document-number' || kind === 'passolig-number') return /^(?=.*\d)[A-Z\d]{5,20}$/.test(number.toUpperCase()) ? number.toUpperCase() : null;
  return /^\d{11}$/.test(number) && (kind === 'tc-number' ? isTurkish : isBelgian)(number) ? number : null;
}

export const showNumber = (kind: NumberKind, number: string) => (kind === 'belgian-number' ? number.replace(/^(..)(..)(..)(...)(..)$/, '$1.$2.$3-$4.$5') : number);
