import type { FeeType } from '@/shared/members/labels';
import { nextPeriod, type Period } from '@/shared/members/periods';

// How money becomes a Membership Period. The portal shows the outcome in advance with the same rules. Days are written as 2026-03-15.

export type PaidFeeType = Exclude<FeeType, 'child'>;
export type FeeYear = { year: number } & Partial<Record<PaidFeeType, number | null>>;

/** Amounts are in euros with at most two decimals. Added up in cents, so 0.1 + 0.2 is 0.3. */
const cents = (euros: number) => Math.round(euros * 100);
export const sum = (amounts: number[]) => amounts.reduce((total, amount) => total + cents(amount), 0) / 100;
export const minus = (a: number, b: number) => (cents(a) - cents(b)) / 100;

/** "80", "80,50" or "80.50". Refuses "1.000", which could mean two things. */
export function readAmount(text: string) {
  const amount = /^\d{1,5}([.,]\d{1,2})?$/.test(text.trim()) ? Number(text.trim().replace(',', '.')) : 0;
  return amount > 0 ? amount : null;
}

/** The amount on the day of payment. Amounts stay in force until a later year has its own. Null when nobody filled one in. */
export function feeOn(years: FeeYear[], type: FeeType, day: string) {
  if (type === 'child') return null;
  const inForce = years.filter(({ year }) => year <= Number(day.slice(0, 4))).sort((a, b) => b.year - a.year)[0];
  return inForce?.[type] ?? null;
}

export type Part = { amount: number; expected: number; paidOn: string; confirmedOn: string };
export type Outcome = {
  /** What the fee was when the first part was paid. */
  due: number;
  /** Still to pay. Zero when the period is paid. */
  missing: number;
  /** Per part: what is left of it after the fee. */
  support: number[];
  period: Period | null;
};

/** What these payments together do for someone whose period ends on `validUntil`. Less than the fee gives no period, more is support. */
export function settle(parts: Part[], validUntil?: string | null): Outcome {
  const due = parts[0]?.expected ?? 0;
  let missing = due;
  const support = parts.map(({ amount }) => {
    const fee = Math.min(amount, missing);
    missing = minus(missing, fee);
    return minus(amount, fee);
  });
  if (!parts.length || missing > 0) return { due, missing, support: parts.map(() => 0), period: null };
  return { due, missing, support, period: nextPeriod(startDay(parts, validUntil), validUntil) };
}

/** The first period starts on the day of confirmation, a late renewal on the day of payment. Paid in parts, the last part counts. */
export const startDay = (parts: Part[], validUntil?: string | null) => parts.map((part) => (validUntil ? part.paidOn : part.confirmedOn)).sort().at(-1)!;

/** Today, except when it replaces a payment that was reversed: correcting a mistake must not move the start of the membership. */
export const confirmationDay = (paidOn: string, reversed: string[], today: string) => (reversed.length ? [paidOn, reversed.toSorted()[0]].sort()[1] : today);
