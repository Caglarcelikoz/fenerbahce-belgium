import { describe, expect, it } from 'vitest';
import { addressOf } from '@/portal/address';
import { accountTotals, choose, inOrder, readFilter, type Row, toCsv, withState } from './list';

const now = new Date('2026-12-30T12:00:00Z');
let id = 0;
const person = (firstName: string, lastName: string, more: Partial<Row> = {}) =>
  withState({ id: ++id, firstName, lastName, feeType: 'standard', accountStatus: 'none', ...more } as Row, now);

const rows = [
  person('Işıl', 'Çağlar', { memberNumber: 142, validUntil: '2027-03-14T12:00:00Z', country: 'BE', province: 'BE22', feeType: 'women', cardPrinted: true, phone: '+32 470 12 34 56' }),
  person('İsmail', 'Gür', { memberNumber: 14, validUntil: '2026-12-29T12:00:00Z', country: 'NL', city: 'Rotterdam', accountStatus: 'active', email: 'ismail@example.com' }),
  person('Ömer', 'Şahin'),
  person('Ümit', 'Ayrılan', { memberNumber: 7, deactivatedOn: '2026-12-01T12:00:00Z', accountStatus: 'active' }),
];
const names = (query: Record<string, string>) => choose(rows, readFilter(query)).map(({ firstName }) => firstName);

describe('the list of members', () => {
  it.each([
    [{}, ['Işıl', 'İsmail', 'Ömer']],
    [{ ara: 'isil' }, ['Işıl']],
    [{ ara: 'IŞIL çağlar' }, ['Işıl']],
    [{ ara: 'CAGLAR isil' }, ['Işıl']],
    [{ ara: 'ISMAIL' }, ['İsmail']],
    [{ ara: 'ısmaıl' }, ['İsmail']],
    [{ ara: 'bfbd142' }, ['Işıl']],
    [{ ara: '047012' }, []],
    [{ ara: '470123456' }, ['Işıl']],
    [{ ara: 'ismail@' }, ['İsmail']],
    [{ durum: 'active' }, ['Işıl']],
    [{ durum: 'lapsed' }, ['İsmail']],
    [{ durum: 'awaiting-payment' }, ['Ömer']],
    [{ durum: 'deactivated' }, ['Ümit']],
    [{ durum: 'hepsi' }, ['Işıl', 'İsmail', 'Ömer', 'Ümit']],
    [{ hesap: 'active' }, ['İsmail']],
    [{ ulke: 'NL' }, ['İsmail']],
    [{ bolge: 'BE22' }, ['Işıl']],
    [{ aidat: 'women' }, ['Işıl']],
    [{ kart: 'yok' }, ['İsmail', 'Ömer']],
    [{ kart: 'yok', hesap: 'none' }, ['Ömer']],
    [{ durum: 'onzin', bolge: 'toString', sayfa: '3' }, ['Işıl', 'İsmail', 'Ömer']],
  ])('%j shows %j', (query, expected) => expect(names(query as Record<string, string>)).toEqual(expected));

  it('counts accounts of current members only', () => expect(accountTotals(rows)).toEqual({ none: 2, 'code-issued': 0, waiting: 0, active: 1 }));

  it('is in the order of the numbers, without a number last', () => expect(inOrder(rows).map(({ memberNumber }) => memberNumber)).toEqual([7, 14, 142, undefined]));

  it('keeps the filter in the address', () => {
    expect(addressOf('/uyeler', readFilter({}))).toBe('/uyeler');
    expect(addressOf('/uyeler', readFilter({ ara: 'a&b', kart: 'yok' }), 2)).toBe('/uyeler?ara=a%26b&kart=yok&sayfa=2');
  });
});

describe('the download', () => {
  const lines = (...people: Row[]) => toCsv(people).split('\r\n');

  it('opens with the right letters and columns', () => {
    const [head, first] = lines(rows[0]);
    expect(head.startsWith('\uFEFF"Üye no";"Ad";"Soyad"')).toBe(true);
    expect(first).toBe(`"BFBD142";"Işıl";"Çağlar";"Aktif";"14.03.2027";"Kadın";"Belçika";"Limburg";"";"'+32 470 12 34 56";"";"Hesap yok";"Evet"`);
  });

  it('never lets a text become a formula or a new column', () => {
    const [, line] = lines(person('=HYPERLINK("x")', 'a";"b\r'));
    expect(line).toContain(`"'=HYPERLINK(""x"")";"a"";""b\r"`);
    for (const start of ['+', '-', '@', '\t']) expect(toCsv([person(`${start}1`, 'x')])).toContain(`"'${start}1"`);
  });
});
