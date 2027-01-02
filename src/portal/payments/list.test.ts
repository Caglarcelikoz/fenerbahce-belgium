import { describe, expect, it } from 'vitest';
import { dueState } from '@/shared/payments/due';
import { asRow, openPart, yearTotals } from './list';

let id = 0;
const payment = (amount: number, paidOn: string, more: object = {}) =>
  asRow({ id: ++id, member: 1, amount, expected: 80, feeType: 'standard', support: 0, paidOn: `${paidOn}T12:00:00.000Z`, method: 'bank', period: 1, reversedOn: null, ...more });

describe('totals per year', () => {
  it('go by the date of payment, with parts of a fee and without what was reversed', () => {
    const rows = [payment(80, '2026-12-31'), payment(100.1, '2027-01-01', { support: 20.1, feeType: 'board' }), payment(30.2, '2027-05-01', { period: null, method: 'cash' }), payment(80, '2027-05-01', { reversedOn: '2027-05-02T12:00:00.000Z', period: null })];
    expect(yearTotals(rows)).toEqual([
      { year: '2027', count: 2, total: 130.3, fee: 110.2, support: 20.1, bank: 100.1, cash: 30.2, unknown: 0, types: { board: 80, standard: 30.2 } },
      { year: '2026', count: 1, total: 80, fee: 80, support: 0, bank: 80, cash: 0, unknown: 0, types: { standard: 80 } },
    ]);
  });
});

it('knows what is still missing', () => {
  const rows = [payment(80, '2026-01-01'), payment(20, '2027-01-01', { period: null }), payment(10.5, '2027-01-02', { period: null, expected: 90 })];
  expect(openPart(rows, 1)).toEqual({ paid: 30.5, missing: 49.5 });
  expect(openPart(rows, 2)).toBeNull();
});

describe('who has to pay', () => {
  const now = new Date('2026-12-31T12:00:00Z');
  it.each([
    [{ state: 'awaiting-payment' }, 'awaiting-payment'],
    [{ state: 'lapsed', validUntil: '2026-12-30T12:00:00Z' }, 'lapsed'],
    [{ state: 'active', validUntil: '2027-03-01T12:00:00Z' }, 'soon'],
    [{ state: 'active', validUntil: '2027-03-02T12:00:00Z' }, null],
    [{ state: 'active', feeType: 'child' }, null],
    [{ state: 'deactivated', validUntil: '2026-12-30T12:00:00Z' }, null],
  ] as const)('%j: %s', (member, due) => expect(dueState({ feeType: 'standard', ...member }, now)).toBe(due));
});
