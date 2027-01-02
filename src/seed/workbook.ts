import { type Value, writeWorkbook } from '@/shared/excel/write';

// An invented member file with the same sheets and columns as the real one, to try and test the import.

const MEMBER = ['Üye No', 'Ad', 'Soyad', 'Durum', 'Aidat Tipi', 'Üye Kartı', 'Görev', 'Kongre Üyesi', 'FB Kongre No', 'Telefon', 'Adres', 'Doğum Tarihi', 'Belçika Kimlik / Pasaport No', 'TC Kimlik No', 'Passolig No', 'Açıklama / Not', 'AİDAT 2026', 'Aidat 2026 (€)', 'Ödeme Tarihi', 'Toplam Ödenen (€)'];
const PAYMENT = ['Ödeme Tarihi', 'Üye No', 'Sezon', 'Tutar (€)', 'Ödeme Şekli', 'Kontrol', 'Beklenen (€)'];
const REMARK = 'İç Saha Maç Talebinde Bulunmamıştır';
/** The numbers that Turkish and Belgian systems use as examples, and invented ones with the right check digits. */
export const EXAMPLE_NUMBERS = { turkish: '10000000146', belgian: `900101001${String(97 - (900101001 % 97)).padStart(2, '0')}`, card: `5901234567${String(5901234567 % 97).padStart(2, '0')}`, passport: 'GA0000000' };

/** Invented people. `from` is the first Member Number. */
export function exampleWorkbook(from = 201) {
  type Extra = Partial<Record<(typeof MEMBER)[number], Value>>;
  const people: Extra[] = [
    { Ad: 'Deniz', Soyad: 'Kaptan', 'Aidat Tipi': 'Yönetim Kurulu', Görev: 'Başkan', 'Kongre Üyesi': 'Evet', 'FB Kongre No': 12345, 'Belçika Kimlik / Pasaport No': EXAMPLE_NUMBERS.card, 'AİDAT 2026': 'ÖDEDİ', 'Üye Kartı': 'Basıldı' },
    { Ad: 'Derya', Soyad: 'Sarı & Lacivert', 'Aidat Tipi': 'Kadın', 'TC Kimlik No': EXAMPLE_NUMBERS.turkish, 'Passolig No': EXAMPLE_NUMBERS.turkish, 'AİDAT 2026': 'ÖDEDİ', 'Üye Kartı': 'Basıldı' },
    { Ad: 'Umut', Soyad: 'Tarihsiz', 'Belçika Kimlik / Pasaport No': EXAMPLE_NUMBERS.passport, 'AİDAT 2026': 'ÖDEDİ' },
    { Ad: 'Toprak', Soyad: 'Ödemedi', 'Kongre Üyesi': 'Evet', 'Belçika Kimlik / Pasaport No': '12345678901', 'AİDAT 2026': 'ÖDEMEDİ', 'Açıklama / Not': 'Aidat ödemesi yapmadı' },
    { Ad: 'Çınar', Soyad: 'Küçük', 'Aidat Tipi': 'Çocuk (Muaf)', 'AİDAT 2026': 'MUAF' },
    { Ad: 'Evren', Soyad: 'Eksik', 'Kongre Üyesi': null, 'AİDAT 2026': 'ÖDEDİ' },
    { Ad: 'Yağmur', 'AİDAT 2026': 'ÖDEDİ', 'Ödeme Tarihi': 'Nakit 2026', 'Toplam Ödenen (€)': 80 },
    { Ad: 'Bulut', Soyad: 'Vazgeçti', 'AİDAT 2026': 'ÖDEMEDİ' },
  ];
  const member = (person: Extra, i: number) => MEMBER.map((name) => {
    const standard: Extra = { 'Üye No': from + i, Durum: 'Aktif', 'Aidat Tipi': 'Tam', 'Üye Kartı': 'Basılacak', Görev: 'Üye', 'Kongre Üyesi': 'Hayır', 'Passolig No': REMARK };
    return person[name] !== undefined ? person[name]! : standard[name] ?? null;
  });
  const paid = (who: number, date: string | null, amount: number | null, method: string | null, check = '✓ Tamam', expected = 80): Value[] => [date ? { day: date } : null, from + who, 2026, amount, method, check, expected];
  return writeWorkbook(Object.entries<Value[][]>({
    'GENEL BAKIŞ': [['Konu'], ['Bu sayfa okunmaz']],
    ÜYELER: [MEMBER, ...people.map(member), ...Array.from({ length: 3 }, (_, i): Value[] => [from + people.length + i])],
    ÖDEMELER: [PAYMENT, paid(0, '2026-04-15', 100, 'Banka Havalesi', '✓ Tamam', 100), paid(1, '2026-08-20', 60, null, '✓ Tamam (+ destek)', 50), paid(2, null, 80, null), paid(5, '2026-09-01', 60, 'Nakit', '⚠ Eksik ödeme')],
    'YÖNETİM KURULU': [['Sıra', 'Görev', 'Ad', 'Soyad', 'Doğum Tarihi', 'Belçika Kimlik No', 'Adres', 'Telefon', 'Üye No (listeden)'], [1, 'Başkan', 'Deniz', 'Kaptan', { day: '1980-05-06' }, '90.01.01-001.' + EXAMPLE_NUMBERS.belgian.slice(9), 'Voorbeeldstraat 12, 1000 Brussel', '0470 00 00 01', from]],
  }).map(([name, rows]) => ({ name, rows })));
}
