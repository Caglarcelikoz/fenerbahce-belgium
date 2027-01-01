import { crc32, deflateRawSync } from 'node:zlib';

// An invented member file with the same sheets and columns as the real one, to try and test the import.

type Value = string | number | null;
const day = (date: string) => Math.round((Date.parse(date) - Date.UTC(1899, 11, 30)) / 86_400_000);
const escape = (text: string) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;');
const letter = (at: number): string => (at < 26 ? '' : letter(Math.floor(at / 26) - 1)) + String.fromCharCode(65 + (at % 26));

function zip(files: [name: string, content: string][]) {
  const [bodies, list]: [Buffer[], Buffer[]] = [[], []];
  let at = 0;
  for (const [name, content] of files) {
    const [title, plain] = [Buffer.from(name), Buffer.from(content)];
    const packed = deflateRawSync(plain);
    const facts = Buffer.alloc(26);
    [20, 0x0800, 8, 0, 0x21].forEach((value, i) => facts.writeUInt16LE(value, i * 2));
    [crc32(plain), packed.length, plain.length].forEach((value, i) => facts.writeUInt32LE(value, 10 + i * 4));
    facts.writeUInt16LE(title.length, 22);
    bodies.push(Buffer.from('PK\x03\x04', 'latin1'), facts, title, packed);
    const rest = Buffer.alloc(14);
    rest.writeUInt32LE(at, 10);
    list.push(Buffer.from('PK\x01\x02\x14\x00', 'latin1'), facts, rest, title);
    at += 30 + title.length + packed.length;
  }
  const size = Buffer.concat(list).length;
  const end = Buffer.alloc(22);
  end.write('PK\x05\x06', 'latin1');
  [files.length, files.length].forEach((value, i) => end.writeUInt16LE(value, 8 + i * 2));
  [size, at].forEach((value, i) => end.writeUInt32LE(value, 12 + i * 4));
  return Buffer.concat([...bodies, ...list, end]);
}

/** Texts go into the shared list, as Excel does; the headings are in row 4. */
function book(sheets: Record<string, Value[][]>) {
  const texts: string[] = [];
  const cell = (value: Value, row: number, at: number) => {
    const ref = `${letter(at)}${row}`;
    return value === null ? `<c r="${ref}" s="1"/>` : typeof value === 'number' ? `<c r="${ref}"><v>${value}</v></c>` : `<c r="${ref}" t="s"><v>${texts.push(value) - 1}</v></c>`;
  };
  const names = Object.keys(sheets);
  const pages = Object.values(sheets).map((rows, i): [string, string] => [`xl/worksheets/sheet${i + 1}.xml`,
    `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${[[names[i]], ...rows].map((cells, j) => `<row r="${j ? j + 3 : 1}">${cells.map((value, at) => cell(value, j ? j + 3 : 1, at)).join('')}</row>`).join('')}</sheetData></worksheet>`]);
  const office = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const links = [...names.map((_, i) => [`rId${i + 1}`, 'worksheet', `worksheets/sheet${i + 1}.xml`]), ['rIdS', 'sharedStrings', 'sharedStrings.xml']];
  const type = (part: string, kind: string) => `<Override PartName="/xl/${part}" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.${kind}+xml"/>`;
  return zip([
    ['[Content_Types].xml', `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>${type('workbook.xml', 'sheet.main')}${type('sharedStrings.xml', 'sharedStrings')}${names.map((_, i) => type(`worksheets/sheet${i + 1}.xml`, 'worksheet')).join('')}</Types>`],
    ['_rels/.rels', `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${office}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ['xl/workbook.xml', `<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="${office}"><sheets>${names.map((name, i) => `<sheet name="${escape(name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`],
    ['xl/_rels/workbook.xml.rels', `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${links.map(([id, kind, target]) => `<Relationship Id="${id}" Type="${office}/${kind}" Target="${target}"/>`).join('')}</Relationships>`],
    ...pages,
    ['xl/sharedStrings.xml', `<sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">${texts.map((text) => `<si><t>${escape(text)}</t></si>`).join('')}</sst>`],
  ]);
}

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
  const paid = (who: number, date: string | null, amount: number | null, method: string | null, check = '✓ Tamam', expected = 80): Value[] => [date && day(date), from + who, 2026, amount, method, check, expected];
  return book({
    'GENEL BAKIŞ': [['Konu'], ['Bu sayfa okunmaz']],
    ÜYELER: [MEMBER, ...people.map(member), ...Array.from({ length: 3 }, (_, i): Value[] => [from + people.length + i])],
    ÖDEMELER: [PAYMENT, paid(0, '2026-04-15', 100, 'Banka Havalesi', '✓ Tamam', 100), paid(1, '2026-08-20', 60, null, '✓ Tamam (+ destek)', 50), paid(2, null, 80, null), paid(5, '2026-09-01', 60, 'Nakit', '⚠ Eksik ödeme')],
    'YÖNETİM KURULU': [['Sıra', 'Görev', 'Ad', 'Soyad', 'Doğum Tarihi', 'Belçika Kimlik No', 'Adres', 'Telefon', 'Üye No (listeden)'], [1, 'Başkan', 'Deniz', 'Kaptan', day('1980-05-06'), '90.01.01-001.' + EXAMPLE_NUMBERS.belgian.slice(9), 'Voorbeeldstraat 12, 1000 Brussel', '0470 00 00 01', from]],
  });
}
