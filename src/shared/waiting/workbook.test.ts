import { expect, it } from 'vitest';
import { EXAMPLE_NUMBERS, exampleWorkbook } from '@/seed/workbook';
import { oldPeriod } from './waiting';
import { readPeople } from './workbook';
import { NotAWorkbook } from './xlsx';

const people = readPeople(exampleWorkbook());
const person = (name: string) => people.find(({ firstName }) => firstName === name)!;

it('reads everyone with a number and a name, and nobody else', () => {
  expect(people.map(({ memberNumber }) => memberNumber)).toEqual([201, 202, 203, 204, 205, 206, 207, 208]);
  expect(person('Derya').lastName).toBe('Sarı & Lacivert');
});

it('fills gaps from the board list and puts every field in its place', () => {
  expect(person('Deniz')).toMatchObject({
    doubts: [], numbers: [{ kind: 'belgian-number', number: EXAMPLE_NUMBERS.belgian }],
    details: {
      feeType: 'board', congressMember: true, congressNumber: '12345', cardPrinted: true, birthDate: '1980-05-06', phone: '+32470000001', address: 'Voorbeeldstraat 12', postalCode: '1000', city: 'Brussel',
      notes: ['Görevi: Başkan'], payment: { amount: 100, paidOn: '2026-04-15', method: 'bank' },
    },
  });
  expect(person('Derya').details).toMatchObject({ feeType: 'women', gender: 'female', payment: { amount: 60, paidOn: '2026-08-20', method: 'unknown' } });
});

it('sorts the numbers by kind', () => {
  expect(person('Derya').numbers).toEqual([{ kind: 'tc-number', number: EXAMPLE_NUMBERS.turkish }, { kind: 'passolig-number', number: EXAMPLE_NUMBERS.turkish }]);
  expect(person('Umut').numbers).toEqual([{ kind: 'document-number', number: EXAMPLE_NUMBERS.passport }]); // the remark about Passolig is no number
  expect(person('Toprak').numbers).toEqual([{ kind: 'document-number', number: '12345678901' }]);
});

it.each([
  ['Umut', ['no-date']],
  ['Toprak', ['unclear-number', 'congress-number']],
  ['Çınar', []],
  ['Evren', ['congress-empty', 'below-fee']],
  ['Yağmur', ['no-last-name', 'no-payment-row', 'no-date']],
  ['Bulut', []],
])('%s: %j', (name, doubts) => expect(person(name).doubts).toEqual(doubts));

it('knows who did not pay', () => {
  expect(['Toprak', 'Çınar', 'Bulut'].map((name) => person(name).details.payment)).toEqual([null, null, null]);
  expect(person('Yağmur').details.payment).toEqual({ amount: 80, paidOn: null, method: 'cash' });
});

it('refuses another file', () => {
  for (const file of [Buffer.alloc(0), Buffer.from('a text'), exampleWorkbook().subarray(0, 900)]) expect(() => readPeople(file)).toThrow(NotAWorkbook);
});

it('counts twelve months from the payment, or the whole year without a date', () => {
  expect(oldPeriod('2026-08-20')).toEqual({ startsOn: '2026-08-20', endsOn: '2027-08-19' });
  expect(oldPeriod(null)).toEqual({ startsOn: '2026-01-01', endsOn: '2026-12-31' });
});
