import { describe, expect, it } from 'vitest';
import { confirmationDay, feeOn, minus, type Part, readAmount, settle, sum } from './rules';

const part = (amount: number, paidOn: string, more: Partial<Part> = {}): Part => ({ amount, expected: 80, paidOn, confirmedOn: paidOn, ...more });

describe('the fee on a day', () => {
  const years = [{ year: 2026, standard: 80, women: 50 }, { year: 2028, standard: 95, women: null }];
  it.each([
    ['standard', '2026-01-01', 80],
    ['standard', '2027-12-31', 80], // nobody filled in 2027, so 2026 stays in force
    ['standard', '2028-01-01', 95],
    ['women', '2027-06-01', 50],
    ['women', '2028-06-01', null],
    ['standard', '2025-12-31', null],
    ['child', '2026-06-01', null],
  ] as const)('%s on %s', (type, day, fee) => expect(feeOn(years, type, day)).toBe(fee));
});

describe('settle', () => {
  it('gives a period for exactly the fee', () =>
    expect(settle([part(80, '2026-03-15')])).toEqual({ due: 80, missing: 0, support: [0], period: { startsOn: '2026-03-15', endsOn: '2027-03-14' } }));

  it('books more than the fee as support', () => expect(settle([part(100.5, '2026-03-15')])).toMatchObject({ support: [20.5], missing: 0 }));

  it('leaves less than the fee open, without a period', () => expect(settle([part(30, '2026-03-15')], '2026-05-01')).toEqual({ due: 80, missing: 50, support: [0], period: null }));

  it('adds up parts; the last one starts the period', () =>
    expect(settle([part(30, '2026-03-15'), part(60, '2026-04-02')])).toEqual({ due: 80, missing: 0, support: [0, 10], period: { startsOn: '2026-04-02', endsOn: '2027-04-01' } }));

  it('keeps the fee of the first part when the amount changes in between', () => expect(settle([part(40, '2026-12-30'), part(40, '2027-01-02', { expected: 90 })])).toMatchObject({ due: 80, missing: 0 }));

  it('starts the first period on the day of confirmation, a late renewal on the day of payment, and lets one in time follow on', () => {
    const late = [part(80, '2027-06-01', { confirmedOn: '2027-06-10' })];
    expect(settle(late).period?.startsOn).toBe('2027-06-10');
    expect(settle(late, '2027-03-14').period?.startsOn).toBe('2027-06-01');
    expect(settle(late, '2027-06-01').period?.startsOn).toBe('2027-06-02');
  });

  it('does nothing without a payment', () => expect(settle([], '2027-03-14').period).toBeNull());
});

it('keeps the start of a membership when a mistake is corrected, but never before the payment', () => {
  expect(confirmationDay('2026-03-12', [], '2026-06-01')).toBe('2026-06-01');
  expect(confirmationDay('2026-03-12', ['2026-03-15'], '2026-06-01')).toBe('2026-03-15');
  expect(confirmationDay('2026-05-20', ['2026-03-15', '2026-03-10'], '2026-06-01')).toBe('2026-05-20');
});

it('reads amounts as people type them, and refuses what could mean two things', () => {
  expect(['80', ' 80,5 ', '80.50', '0', '-5', '1.000', '1e3', '80,505', '', '100000'].map(readAmount)).toEqual([80, 80.5, 80.5, null, null, null, null, null, null, null]);
});

it('adds up in cents', () => {
  expect(sum([0.1, 0.2, 19.99])).toBe(20.29);
  expect(minus(80, 79.9)).toBe(0.1);
});
