import { HOME_COUNTRY } from './places';

/** Countries where people leave the country code out. Anyone else types it. */
const CALLING_CODES: Partial<Record<string, string>> = { BE: '32', NL: '31', DE: '49', LU: '352', FR: '33', GB: '44', TR: '90', AT: '43', CH: '41', DK: '45', NO: '47', SE: '46' };
/** Here a number does not start with a zero. */
const WITHOUT_ZERO = ['LU', 'DK', 'NO'];

/** +32470123456, or null when it cannot be a phone number. `country` is where someone lives. */
export function internationalPhone(typed: string, country: string = HOME_COUNTRY) {
  if (/[^\d\s+()./-]/.test(typed)) return null;
  const plain = typed.replace(/\(0\)/g, '').replace(/[^\d+]/g, '').replace(/^00/, '+');
  const code = CALLING_CODES[country];
  const number = plain.startsWith('+') ? plain : code && (plain.startsWith('0') ? `+${code}${plain.slice(1)}` : WITHOUT_ZERO.includes(country) ? `+${code}${plain}` : '');
  // A Belgian number has eight digits, or nine for a mobile one.
  return number && /^\+[1-9]\d{7,14}$/.test(number) && (!number.startsWith('+32') || /^\+32[1-9]\d{7,8}$/.test(number)) ? number : null;
}
