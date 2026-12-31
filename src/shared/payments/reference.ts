// The Belgian structured communication, by which a transfer finds its member: +++100/0012/00197+++.
// Made of the member and the period, so it is always the same one and nothing has to be kept.
// It is no secret: whoever knows it can only pay for this person.

const FEE = '1'; // the first digit says what is paid, so other payments can get their own

/** The last two digits. Zero is written as 97. */
const check = (digits: string) => String(Number(digits) % 97 || 97).padStart(2, '0');

/** `period` counts from 1: the first one of this member, the second, and so on. */
export function feeReference(memberId: number, period: number) {
  if (!Number.isInteger(memberId) || memberId < 1 || memberId > 999_999 || !Number.isInteger(period) || period < 1 || period > 999) throw new RangeError('No reference for this member and period.');
  const ten = `${FEE}${String(memberId).padStart(6, '0')}${String(period).padStart(3, '0')}`;
  const all = ten + check(ten);
  return `+++${all.slice(0, 3)}/${all.slice(3, 7)}/${all.slice(7)}+++`;
}

/** Reads one as it stands on a bank statement, with or without signs. Null for anything else, also with one wrong digit. */
export function readFeeReference(typed: string) {
  const digits = /^[\d+*/.\s-]+$/.test(typed) ? typed.replace(/\D/g, '') : '';
  if (digits.length !== 12 || digits[0] !== FEE || check(digits.slice(0, 10)) !== digits.slice(10)) return null;
  const [memberId, period] = [Number(digits.slice(1, 7)), Number(digits.slice(7, 10))];
  return memberId && period ? { memberId, period } : null;
}
