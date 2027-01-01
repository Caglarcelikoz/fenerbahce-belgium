import type { Member } from '@/payload-types';
import { ACCOUNT_LABELS, type AccountStatus, dateText, FEE_TYPES, memberNumberText, STATUS_LABELS } from '@/shared/members/labels';
import { countryName, PROVINCES } from '@/shared/members/places';
import { type MemberStatus, memberStatus } from '@/shared/members/status';
import { readFeeReference } from '@/shared/payments/reference';

// The list, its filters and the download use the same code, so they always show the same people.
// The whole register is a few hundred small rows. Searching here keeps one rule for the status and finds Turkish letters.

export const LIST_FIELDS = {
  firstName: true, lastName: true, memberNumber: true, validUntil: true, deactivatedOn: true, feeType: true, country: true, province: true, city: true,
  phone: true, email: true, accountStatus: true, lastSignInAt: true, cardPrinted: true, congressMember: true,
} as const;
export type Row = Pick<Member, 'id' | keyof typeof LIST_FIELDS> & { state: MemberStatus };

export const withState = (member: Omit<Row, 'state'>, now = new Date()): Row => ({ ...member, state: memberStatus(member, now) });

/** Names as in the address of the page. An empty value filters nothing. */
const FILTERS = { ara: null, durum: { hepsi: '', ...STATUS_LABELS }, hesap: ACCOUNT_LABELS, ulke: null, bolge: PROVINCES, aidat: FEE_TYPES, kart: { yok: '' } } as const;
export type Filter = Record<keyof typeof FILTERS, string>;

export function readFilter(query: Record<string, string | string[] | undefined>): Filter {
  const read = (name: keyof typeof FILTERS) => {
    const [value, known] = [query[name], FILTERS[name]];
    if (typeof value !== 'string') return '';
    return !known ? value.trim().slice(0, 100) : Object.hasOwn(known, value) ? value : '';
  };
  return Object.fromEntries(Object.keys(FILTERS).map((name) => [name, read(name as keyof typeof FILTERS)])) as Filter;
}

/** So that "isil" finds "Işıl" and "ISIL". */
const plain = (text: string) => text.toLocaleLowerCase('tr').replaceAll('ı', 'i').normalize('NFD').replace(/\p{M}/gu, '');

function matches(row: Row, words: string[]) {
  const digits = row.phone?.replace(/\D/g, '');
  const text = plain([row.firstName, row.lastName, row.memberNumber && `${memberNumberText(row.memberNumber)} ${row.memberNumber}`, row.email, row.phone, digits].filter(Boolean).join(' '));
  return words.every((word) => text.includes(word));
}

/** By name, number, phone or email, with the words in any order. The reference of a bank transfer finds its member. */
export function search<Found extends Row>(rows: Found[], typed: string) {
  const reference = readFeeReference(typed);
  if (reference) return rows.filter(({ id }) => id === reference.memberId);
  const words = plain(typed).split(/\s+/).filter(Boolean);
  return rows.filter((row) => matches(row, words));
}

/** Without a chosen status the list leaves out whoever was removed. */
export const isCurrent = (row: Row) => row.state !== 'deactivated';

export function choose(rows: Row[], filter: Filter) {
  return search(rows, filter.ara).filter((row) =>
    (filter.durum === 'hepsi' || (filter.durum ? row.state === filter.durum : isCurrent(row))) &&
    (!filter.hesap || row.accountStatus === filter.hesap) &&
    (!filter.ulke || row.country === filter.ulke) &&
    (!filter.bolge || row.province === filter.bolge) &&
    (!filter.aidat || row.feeType === filter.aidat) &&
    (!filter.kart || !row.cardPrinted));
}

/** By number; whoever has none yet comes last, by name. */
export const inOrder = (rows: Row[]) =>
  rows.toSorted((a, b) => (a.memberNumber ?? Infinity) - (b.memberNumber ?? Infinity) || `${a.lastName} ${a.firstName}`.localeCompare(`${b.lastName} ${b.firstName}`, 'tr') || a.id - b.id);

export function accountTotals(rows: Row[]) {
  const totals = Object.fromEntries(Object.keys(ACCOUNT_LABELS).map((state) => [state, 0])) as Record<AccountStatus, number>;
  for (const row of rows) if (isCurrent(row)) totals[row.accountStatus]++;
  return totals;
}

/** A spreadsheet runs a cell that starts like a formula, and members type these texts themselves. */
const cell = (value: string | number | null | undefined) => {
  const text = String(value ?? '');
  return `"${(/^[=+\-@\t\r]/.test(text) ? `'${text}` : text).replaceAll('"', '""')}"`;
};

/** Opens in Excel with the right letters and columns: a mark at the start, and semicolons as Belgium and Turkey use. */
export function toCsv(rows: Row[]) {
  const head = ['Üye no', 'Ad', 'Soyad', 'Durum', 'Geçerlilik sonu', 'Aidat türü', 'Ülke', 'Bölge', 'Şehir', 'Telefon', 'E-posta', 'Hesap', 'Kart basıldı'];
  const lines = rows.map((row) => [
    row.memberNumber && memberNumberText(row.memberNumber), row.firstName, row.lastName, STATUS_LABELS[row.state], row.validUntil && dateText(row.validUntil), FEE_TYPES[row.feeType],
    row.country && countryName(row.country), row.province && PROVINCES[row.province], row.city, row.phone, row.email, ACCOUNT_LABELS[row.accountStatus], row.cardPrinted ? 'Evet' : 'Hayır',
  ]);
  return `\uFEFF${[head, ...lines].map((line) => line.map(cell).join(';')).join('\r\n')}\r\n`;
}
