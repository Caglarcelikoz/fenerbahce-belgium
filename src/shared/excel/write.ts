import { crc32, deflateRawSync } from 'node:zlib';

// Writes an Excel file with plain values: no formulas, so nothing in it can run.

/** A day is `{ day: '2027-01-31' }`. */
export type Value = string | number | { day: string } | null;
export type SheetOut = {
  name: string;
  /** Shown above the table; the name of the sheet when left out. */
  title?: string;
  note?: string;
  /** The headings first. They go in row 4, as in the workbook of the association. */
  rows: Value[][];
};

const dayNumber = (day: string) => Math.round((Date.parse(day) - Date.UTC(1899, 11, 30)) / 86_400_000);
// XML does not take these, and one of them would make the whole file unreadable.
const escape = (text: string) => text.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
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
    at += 4 + facts.length + title.length + packed.length;
  }
  const size = Buffer.concat(list).length;
  const end = Buffer.alloc(22);
  end.write('PK\x05\x06', 'latin1');
  [files.length, files.length].forEach((value, i) => end.writeUInt16LE(value, 8 + i * 2));
  [size, at].forEach((value, i) => end.writeUInt32LE(value, 12 + i * 4));
  return Buffer.concat([...bodies, ...list, end]);
}

const MAIN = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const OFFICE = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
/** By place in `cellXfs` below. */
const STYLE = { plain: 0, heading: 1, day: 2, title: 3, note: 4, quoted: 5 };
const STYLES = `<styleSheet xmlns="${MAIN}"><numFmts count="1"><numFmt numFmtId="164" formatCode="dd\\.mm\\.yyyy"/></numFmts>
<fonts count="4"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font><font><b/><sz val="16"/><color rgb="FF06122B"/><name val="Calibri"/></font><font><i/><sz val="10"/><color rgb="FF5B6478"/><name val="Calibri"/></font></fonts>
<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF06122B"/></patternFill></fill></fills>
<borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs>
<cellXfs count="6"><xf/><xf fontId="1" fillId="2" applyFont="1" applyFill="1"/><xf numFmtId="164" applyNumberFormat="1"/><xf fontId="2" applyFont="1"/><xf fontId="3" applyFont="1"/><xf quotePrefix="1"/></cellXfs></styleSheet>`;

const width = (value: Value) => (value === null ? 0 : typeof value === 'object' ? 10 : String(value).length);

export function writeWorkbook(sheets: SheetOut[]): Buffer {
  const texts = new Map<string, number>();
  const cell = (value: Value, row: number, at: number, style = STYLE.plain) => {
    const ref = `r="${letter(at)}${row}"`;
    if (value === null || value === '') return '';
    if (typeof value === 'number') return `<c ${ref} s="${style}"><v>${value}</v></c>`;
    if (typeof value === 'object') return `<c ${ref} s="${STYLE.day}"><v>${dayNumber(value.day)}</v></c>`;
    if (!texts.has(value)) texts.set(value, texts.size);
    // Without this mark Excel makes a formula of such a text as soon as someone opens the cell to change it.
    return `<c ${ref} s="${/^[=+\-@\t\r]/.test(value) ? STYLE.quoted : style}" t="s"><v>${texts.get(value)}</v></c>`;
  };
  const line = (row: number, values: Value[], style?: number) => `<row r="${row}">${values.map((value, at) => cell(value, row, at, style)).join('')}</row>`;
  const pages = sheets.map(({ name, title = name, note, rows: [headings = [], ...rows] }, i): [string, string] => {
    const widths = headings.map((heading, at) => Math.min(Math.max(width(heading) + 4, rows.reduce((most, row) => Math.max(most, width(row[at] ?? null)), 0) + 2), 50));
    return [`xl/worksheets/sheet${i + 1}.xml`, `<worksheet xmlns="${MAIN}"><sheetViews><sheetView workbookViewId="0"${i ? '' : ' tabSelected="1"'}><pane ySplit="4" topLeftCell="A5" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>${
      widths.length ? `<cols>${widths.map((size, at) => `<col min="${at + 1}" max="${at + 1}" width="${size}" customWidth="1"/>`).join('')}</cols>` : ''
    }<sheetData>${line(1, [title], STYLE.title)}${note ? line(2, [note], STYLE.note) : ''}${line(4, headings, STYLE.heading)}${rows.map((row, at) => line(at + 5, row)).join('')}</sheetData>${
      rows.length ? `<autoFilter ref="A4:${letter(headings.length - 1)}${rows.length + 4}"/>` : ''}</worksheet>`];
  });
  const links = [...sheets.map((_, i) => [`rId${i + 1}`, 'worksheet', `worksheets/sheet${i + 1}.xml`]), ['rIdS', 'sharedStrings', 'sharedStrings.xml'], ['rIdT', 'styles', 'styles.xml']];
  const type = (part: string, kind: string) => `<Override PartName="/xl/${part}" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.${kind}+xml"/>`;
  const files: [string, string][] = [
    ['[Content_Types].xml', `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>${type('workbook.xml', 'sheet.main')}${type('sharedStrings.xml', 'sharedStrings')}${type('styles.xml', 'styles')}${sheets.map((_, i) => type(`worksheets/sheet${i + 1}.xml`, 'worksheet')).join('')}</Types>`],
    ['_rels/.rels', `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${OFFICE}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ['xl/workbook.xml', `<workbook xmlns="${MAIN}" xmlns:r="${OFFICE}"><sheets>${sheets.map(({ name }, i) => `<sheet name="${escape(name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`],
    ['xl/_rels/workbook.xml.rels', `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${links.map(([id, kind, target]) => `<Relationship Id="${id}" Type="${OFFICE}/${kind}" Target="${target}"/>`).join('')}</Relationships>`],
    ['xl/styles.xml', STYLES],
    ...pages,
    ['xl/sharedStrings.xml', `<sst xmlns="${MAIN}">${[...texts.keys()].map((text) => `<si><t xml:space="preserve">${escape(text)}</t></si>`).join('')}</sst>`],
  ];
  return zip(files.map(([name, content]) => [name, `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n${content}`]));
}
