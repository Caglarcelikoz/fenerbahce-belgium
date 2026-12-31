/** Without spaces and in capitals, as banks exchange it. */
export const plainIban = (typed: string) => typed.replace(/\s/g, '').toUpperCase();

/** In groups of four, as people read it. */
export const ibanText = (iban: string) => plainIban(iban).replace(/(.{4})(?=.)/g, '$1 ');

/** The check digits are right, so a typing mistake is noticed. It says nothing about whose account it is. */
export function isIban(typed: string) {
  const iban = plainIban(typed);
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(iban) || (iban.startsWith('BE') && iban.length !== 16)) return false;
  const digits = (iban.slice(4) + iban.slice(0, 4)).replace(/[A-Z]/g, (letter) => String(letter.charCodeAt(0) - 55));
  return BigInt(digits) % 97n === 1n;
}

/** The letters and signs that every bank in Europe accepts in a transfer. No Turkish letters. */
export const isBankName = (name: string) => /^[A-Za-z0-9/?:().,'+ -]{1,70}$/.test(name) && !!name.trim();
