import { expect, it } from 'vitest';
import type { Value } from '@/shared/excel/write';
import { asRow } from '@/portal/payments/list';
import { type Exported, sheetsOf } from './workbook';

const now = new Date('2027-06-01T12:00:00Z');
const member = (id: number, more: Partial<Exported>): Exported => ({ id, firstName: `Kişi ${id}`, lastName: 'Deneme', memberNumber: id, feeType: 'standard', accountStatus: 'none', validUntil: '2027-12-31T12:00:00.000Z', ...more });
const payment = (id: number, who: number, amount: number, paidOn: string, more: object = {}) =>
  asRow({ id, member: who, amount, expected: 80, feeType: 'standard', support: 0, paidOn: `${paidOn}T12:00:00.000Z`, method: 'bank', period: 1, ...more });

const sheets = new Map(sheetsOf({
  members: [member(1, { memberNumber: null, validUntil: null }), member(2, {}), member(3, { validUntil: '2027-03-01T12:00:00.000Z' }), member(4, { deactivatedOn: '2027-02-01T12:00:00.000Z', deactivationReason: 'Taşındı' })],
  payments: [payment(1, 2, 100.1, '2027-01-05', { support: 20.1 }), payment(2, 3, 30, '2027-05-01', { period: null }), payment(3, 4, 50, '2026-02-01', { feeType: 'women', dayUnknown: true }), payment(4, 2, 80, '2027-01-04', { reversedOn: '2027-01-05T12:00:00.000Z', period: null })],
  fees: [{ id: 1, year: 2027, standard: 90, updatedAt: '', createdAt: '' }], sponsors: [{ id: 9, name: 'Fırın' }],
  contributions: [{ sponsor: 9, year: 2027, amount: 250, state: 'paid' }, { sponsor: 9, year: 2027, amount: 500, state: 'pledged' }],
}, now).map(({ name, rows }) => [name, rows]));
/** A row by the names of the columns. */
const row = (sheet: string, at: number) => Object.fromEntries(sheets.get(sheet)![0].map((name, i) => [name, sheets.get(sheet)![at][i]])) as Record<string, Value>;
const column = (sheet: string, name: string) => sheets.get(sheet)!.slice(1).map((values) => values[sheets.get(sheet)![0].indexOf(name)]);

it('adds up per year: fee types and support apart, equal to the payments', () => {
  expect(row('Özet', 1)).toMatchObject({ Yıl: 2027, 'Ödeme sayısı': 2, 'Aidat: Standart': 110, 'Aidat: Kadın': 0, 'Aidat toplamı': 110, Destek: 20.1, 'Aidat ve destek': 130.1, Sponsorlar: 250 });
  expect(row('Özet', 2)).toMatchObject({ Yıl: 2026, 'Aidat: Kadın': 50, 'Aidat ve destek': 50 });
  const total = (column('Ödemeler', 'Tutar (€)') as number[]).reduce((sum, amount) => sum + amount, 0);
  expect(total).toBeCloseTo((column('Özet', 'Aidat ve destek') as number[]).reduce((sum, amount) => sum + amount, 0));
});

it('puts who left apart, and who has no number yet last', () => {
  expect(column('Üyeler', 'Üye no')).toEqual([2, 3, null]);
  expect(sheets.get('Ayrılanlar')![1]).toEqual([4, 'Kişi 4', 'Deneme', { day: '2027-02-01' }, 'Taşındı']);
  expect(row('Ödemeler', 3)['Ödeme tarihi']).toBeNull(); // nobody knows the day
});

it('says what each one still has to pay', () => {
  expect(column('Ödemeyenler', 'Üye no')).toEqual([null, 3]);
  expect(column('Ödemeyenler', 'Kalan tutar (€)')).toEqual([90, 50]); // the fee, and what is missing of a part
});
