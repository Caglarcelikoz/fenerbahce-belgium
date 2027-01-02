import { inflateRawSync } from 'node:zlib';
import { expect, it } from 'vitest';
import { dayOf, readWorkbook } from '@/shared/waiting/xlsx';
import { writeWorkbook } from './write';

const file = writeWorkbook([{ name: 'Üyeler & co', title: 'Başlık', rows: [['Ad', 'Tutar', 'Gün'], ['=1+1', 80.5, { day: '2027-01-31' }], ['Şule <b> "x"\u0001', null, null]] }]);

it('writes what our own reader gets back', () => {
  const sheet = readWorkbook(file, ['Üyeler & co']).get('Üyeler & co')!;
  expect([...sheet.keys()]).toEqual([1, 4, 5, 6]);
  expect([sheet.get(5)!.get(1), sheet.get(5)!.get(2), dayOf(sheet.get(5)!.get(3))]).toEqual(['=1+1', 80.5, '2027-01-31']);
  expect([...sheet.get(6)!.values()]).toEqual(['Şule <b> "x"']);
});

it('marks a text that looks like a formula as text, and holds no formula', () => {
  const at = file.indexOf('xl/worksheets/sheet1.xml');
  const xml = inflateRawSync(file.subarray(at + 24)).toString();
  expect(xml).toContain('<c r="A5" s="5" t="s">');
  expect(xml).not.toContain('<f>');
});
