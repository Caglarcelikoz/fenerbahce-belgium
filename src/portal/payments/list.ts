import type { Payment } from '@/payload-types';
import { type Row, search } from '@/portal/members/list';
import { dayInBelgium } from '@/shared/members/status';
import { METHODS, PAYMENT_STATES, type PaymentState, paymentState } from '@/shared/payments/labels';
import { minus, sum } from '@/shared/payments/rules';

// The list and the totals are made from the same payments, so they always agree.

export const PAYMENT_FIELDS = { member: true, amount: true, expected: true, support: true, paidOn: true, method: true, period: true, reversedOn: true } as const;
type Saved = Pick<Payment, 'id' | keyof typeof PAYMENT_FIELDS>;
export type PaymentRow = Omit<Saved, 'member' | 'paidOn'> & { member: number; paidOn: string; state: PaymentState };

export const asRow = (payment: Saved): PaymentRow => ({ ...payment, member: payment.member as number, paidOn: dayInBelgium(payment.paidOn), state: paymentState(payment) });

const yearOf = ({ paidOn }: { paidOn: string }) => paidOn.slice(0, 4);

export type YearTotal = { year: string; count: number; total: number; fee: number; support: number; bank: number; cash: number };

/** Income per calendar year, by the date of payment. What was reversed never came in; a part of a fee did. */
export function yearTotals(rows: PaymentRow[]): YearTotal[] {
  const years = Map.groupBy(rows.filter(({ state }) => state !== 'reversed'), yearOf);
  return [...years].sort(([a], [b]) => b.localeCompare(a)).map(([year, paid]) => {
    const [total, support] = [sum(paid.map(({ amount }) => amount)), sum(paid.map((row) => row.support))];
    const by = (method: PaymentRow['method']) => sum(paid.filter((row) => row.method === method).map(({ amount }) => amount));
    return { year, count: paid.length, total, fee: minus(total, support), support, bank: by('bank'), cash: by('cash') };
  });
}

/** Names as in the address of the page. */
export type PaymentFilter = { ara: string; yil: string; yontem: string; durum: string };

export function readPaymentFilter(query: Record<string, string | string[] | undefined>): PaymentFilter {
  const get = (name: string) => (typeof query[name] === 'string' ? query[name].trim().slice(0, 100) : '');
  const known = (value: string, options: object) => (Object.hasOwn(options, value) ? value : '');
  return { ara: get('ara'), yil: /^\d{4}$/.test(get('yil')) ? get('yil') : '', yontem: known(get('yontem'), METHODS), durum: known(get('durum'), PAYMENT_STATES) };
}

export function choosePayments(rows: PaymentRow[], filter: PaymentFilter, members: Row[]) {
  const people = filter.ara ? new Set(search(members, filter.ara).map(({ id }) => id)) : null;
  return rows.filter((row) =>
    (!filter.yil || yearOf(row) === filter.yil) && (!filter.yontem || row.method === filter.yontem) && (!filter.durum || row.state === filter.durum) && (!people || people.has(row.member)));
}

/** What this member paid towards the next period, and what is missing. Null when nothing is open. */
export function openPart(rows: PaymentRow[], member: number) {
  const open = rows.filter((row) => row.member === member && row.state === 'open').sort((a, b) => a.id - b.id);
  const paid = sum(open.map(({ amount }) => amount));
  return open.length ? { paid, missing: minus(open[0].expected, paid) } : null;
}

/** How long before the end someone shows up as "has to pay". */
export const SOON_DAYS = 60;
export const DUE_STATES = { 'awaiting-payment': 'Ödeme bekliyor', lapsed: 'Süresi doldu', soon: `${SOON_DAYS} gün içinde bitiyor` } as const;
export type DueState = keyof typeof DUE_STATES;

/** Whether this member has to pay now or soon. */
export function dueState(member: Pick<Row, 'state' | 'validUntil' | 'feeType'>, now = new Date()): DueState | null {
  if (member.state === 'awaiting-payment' || member.state === 'lapsed') return member.state;
  if (member.state !== 'active' || member.feeType === 'child' || !member.validUntil) return null;
  return dayInBelgium(member.validUntil) <= dayInBelgium(new Date(now.getTime() + SOON_DAYS * 86_400_000)) ? 'soon' : null;
}

/** Whoever waits for the first payment comes first, then by the end of the period, the latest first. */
export const dueRows = (members: Row[], now = new Date()) =>
  members.map((row) => ({ ...row, due: dueState(row, now) })).filter((row): row is Row & { due: DueState } => !!row.due)
    .sort((a, b) => (b.validUntil ?? '9').localeCompare(a.validUntil ?? '9') || a.id - b.id);
