import { type NumberKind, readNumber } from '@/shared/identity/numbers';
import type { FeeType } from '@/shared/members/labels';
import { internationalPhone } from '@/shared/members/phone';
import { type Cell, dayOf, NotAWorkbook, readWorkbook, type Sheet } from './xlsx';

// From the Excel workbook of the association to people who wait for the board. Story FB-07 says per column what goes where.

/** What the board has to look at before it confirms someone. */
export const DOUBTS = {
  'no-last-name': 'Soyadı yok.',
  'not-active': 'Excel\'de durumu "Aktif" değil.',
  'fee-type': 'Aidat türü okunamadı.',
  'board-fee': 'Yönetim aidatı ödüyor ama yönetim kurulu listesinde yok.',
  'congress-empty': 'Kongre üyesi olup olmadığı yazmıyor.',
  'congress-number': 'Kongre üyesi, ama kongre numarası yok.',
  'no-payment-row': 'Ödedi yazıyor, ama ödemeler sayfasında kaydı yok.',
  'no-date': 'Ödeme tarihi yok.',
  'no-amount': 'Ödenen tutar yazmıyor; beklenen tutar alındı.',
  'below-fee': 'Aidattan az ödemiş.',
  'several-payments': 'Birden fazla ödemesi var; yalnızca sonuncusu alındı.',
  'unclear-number': 'Kimlik numarası tanınmadı: pasaport, başka bir belge veya yazım hatası olabilir. "Pasaport veya belge no" olarak alındı.',
  'shared-number': 'Aynı kimlik numarası başka bir üyede de var.',
} as const;
export type Doubt = keyof typeof DOUBTS;

export type WorkbookPayment = { amount: number | null; /** Null when nobody wrote it down. */ paidOn: string | null; method: 'bank' | 'cash' | 'unknown' };
export type Details = {
  feeType: FeeType;
  gender?: 'female';
  birthDate?: string;
  phone?: string;
  address?: string;
  postalCode?: string;
  city?: string;
  congressMember: boolean;
  congressNumber?: string;
  cardPrinted: boolean;
  /** What the board wrote about someone. Only shown, it does not go into the register. */
  notes: string[];
  /** Null for who did not pay and for an exempt child. */
  payment: WorkbookPayment | null;
};
export type Person = { memberNumber: number; firstName: string; lastName: string; doubts: Doubt[]; details: Details; numbers: { kind: NumberKind; number: string }[] };

const FEES: Record<string, FeeType> = { Tam: 'standard', Kadın: 'women', 'Genç (18-25)': 'youth', 'Yönetim Kurulu': 'board', 'Çocuk (Muaf)': 'child' };

type Row = (name: string) => Cell | undefined;

/** The rows below the headings, read by the name of a column, so a moved column does no harm. */
function table(sheet: Sheet | undefined, ...needed: string[]): Row[] {
  const headings = sheet && [...sheet].find(([, cells]) => needed.every((name) => [...cells.values()].includes(name)));
  if (!headings) throw new NotAWorkbook();
  const columns = new Map([...headings[1]].map(([at, name]) => [String(name), at]));
  return [...sheet].filter(([row]) => row > headings[0]).map(([, cells]) => (name) => cells.get(columns.get(name) ?? 0));
}

const words = (cell: Cell | undefined) => String(cell ?? '').replace(/\s+/g, ' ').trim();
const number = (cell: Cell | undefined) => (typeof cell === 'number' ? cell : null);
const tidy = (cell: Cell | undefined) => words(cell).replace(/[\s.\-/]/g, '').toUpperCase();

/** The number on a Belgian identity card: ten digits and two that check them. It changes with every new card, so it is of no use. */
const isCardNumber = (typed: string) => /^\d{12}$/.test(typed) && (Number(typed.slice(0, 10)) % 97 || 97) === Number(typed.slice(10));

function numbersOf(row: Row, board?: Row) {
  const found = new Map<NumberKind, string>();
  const doubts: Doubt[] = [];
  const typed = [row('Belçika Kimlik / Pasaport No'), board?.('Belçika Kimlik No'), row('TC Kimlik No')].map(tidy).filter(Boolean);
  for (const one of typed) {
    const [turkish, belgian] = [readNumber('tc-number', one.replace(/^BE/, '')), readNumber('belgian-number', one.replace(/^BE/, ''))];
    if (turkish) found.set('tc-number', turkish);
    else if (belgian) found.set('belgian-number', found.get('belgian-number') ?? belgian);
    else if (!isCardNumber(one)) {
      const other = readNumber('document-number', one);
      if (other) found.set('document-number', other);
      // A letter in front says that it is a passport or another card.
      if (!other || /^\d+$/.test(one) || /^BE\d/.test(one)) doubts.push('unclear-number');
    }
  }
  // Without a number this column holds a remark.
  const passolig = readNumber('passolig-number', tidy(row('Passolig No')));
  if (passolig) found.set('passolig-number', passolig);
  return { numbers: [...found].map(([kind, value]) => ({ kind, number: value })), doubts };
}

/** "Straat 12, 1000 Brussel" in parts. Anything else stays together for the board. */
function addressOf(typed: string): Pick<Details, 'address' | 'postalCode' | 'city'> {
  const [, address, postalCode, city] = /^(.+?)[\s,]+(\d{4})\s+(\p{L}.*)$/u.exec(typed) ?? [];
  return city ? { address, postalCode, city } : typed ? { address: typed } : {};
}

function paymentOf(row: Row, payments: Row[], feeType: FeeType, doubts: Doubt[]): WorkbookPayment | null {
  if (feeType === 'child') return null;
  const last = payments.toSorted((a, b) => (number(b('Sezon')) ?? 0) - (number(a('Sezon')) ?? 0))[0];
  if (payments.length > 1) doubts.push('several-payments');
  let payment: WorkbookPayment | null = null;
  if (last) {
    const method = words(last('Ödeme Şekli'));
    payment = { amount: number(last('Tutar (€)')) || null, paidOn: dayOf(last('Ödeme Tarihi')), method: method === 'Nakit' ? 'cash' : method === 'Banka Havalesi' ? 'bank' : 'unknown' };
    if (!payment.amount) {
      doubts.push('no-amount');
      payment.amount = number(last('Beklenen (€)')) || null;
    }
    if (words(last('Kontrol')).includes('Eksik')) doubts.push('below-fee');
  } else if (row('AİDAT 2026') === 'ÖDEDİ') {
    doubts.push('no-payment-row');
    payment = { amount: number(row('Toplam Ödenen (€)')) || number(row('Aidat 2026 (€)')), paidOn: null, method: /nakit/i.test(words(row('Ödeme Tarihi'))) ? 'cash' : 'unknown' };
  }
  if (payment && !payment.paidOn) doubts.push('no-date');
  return payment;
}

/** Everyone with a Member Number. Former members without one are not read. */
export function readPeople(file: Buffer): Person[] {
  const sheets = readWorkbook(file, ['ÜYELER', 'ÖDEMELER', 'YÖNETİM KURULU']);
  const hasNumber = (name: string) => (row: Row) => Number.isInteger(row(name)) && Number(row(name)) > 0;
  const payments = Map.groupBy(table(sheets.get('ÖDEMELER'), 'Üye No', 'Sezon').filter(hasNumber('Üye No')), (row) => Number(row('Üye No')));
  const board = new Map(table(sheets.get('YÖNETİM KURULU'), 'Görev', 'Üye No (listeden)').map((row) => [Number(row('Üye No (listeden)')), row]));

  const people = table(sheets.get('ÜYELER'), 'Üye No', 'Ad', 'Soyad', 'Aidat Tipi').filter(hasNumber('Üye No')).filter((row) => words(row('Ad')) || words(row('Soyad'))).map((row): Person => {
    const memberNumber = Number(row('Üye No'));
    const onBoard = board.get(memberNumber);
    const either = (name: string) => row(name) ?? onBoard?.(name);
    const [lastName, fee, congress, phone] = [words(row('Soyad')), words(row('Aidat Tipi')), words(row('Kongre Üyesi')), words(either('Telefon'))];
    const feeType = FEES[fee] ?? 'standard';
    const { numbers, doubts } = numbersOf(row, onBoard);
    const congressNumber = words(row('FB Kongre No'));
    if (!lastName) doubts.push('no-last-name');
    if (words(row('Durum')) !== 'Aktif') doubts.push('not-active');
    if (!FEES[fee]) doubts.push('fee-type');
    if (feeType === 'board' && !onBoard) doubts.push('board-fee');
    if (!congress) doubts.push('congress-empty');
    if (congress === 'Evet' && !congressNumber) doubts.push('congress-number');
    const payment = paymentOf(row, payments.get(memberNumber) ?? [], feeType, doubts);
    const task = words(row('Görev'));
    return {
      memberNumber, firstName: words(row('Ad')), lastName, doubts, numbers,
      details: {
        feeType, payment, congressMember: congress === 'Evet', cardPrinted: words(row('Üye Kartı')) === 'Basıldı',
        notes: [task && task !== 'Üye' ? `Görevi: ${task}` : '', words(row('Açıklama / Not'))].filter(Boolean),
        ...(congressNumber && { congressNumber }),
        ...(feeType === 'women' && { gender: 'female' as const }),
        ...(dayOf(either('Doğum Tarihi')) && { birthDate: dayOf(either('Doğum Tarihi'))! }),
        ...(phone && { phone: internationalPhone(phone) ?? phone }),
        ...addressOf(words(either('Adres'))),
      },
    };
  });
  if (!people.length || new Set(people.map(({ memberNumber }) => memberNumber)).size !== people.length) throw new NotAWorkbook();

  const owners = Map.groupBy(people.flatMap(({ memberNumber, numbers }) => numbers.filter(({ kind }) => kind !== 'passolig-number').map((one) => ({ memberNumber, key: `${one.kind}:${one.number}` }))), ({ key }) => key);
  const shared = new Set([...owners.values()].filter((same) => same.length > 1).flat().map(({ memberNumber }) => memberNumber));
  return people.map((person) => ({ ...person, doubts: [...new Set([...person.doubts, ...(shared.has(person.memberNumber) ? ['shared-number' as const] : [])])] }));
}
