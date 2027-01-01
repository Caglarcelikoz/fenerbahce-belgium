import { inflateRawSync } from 'node:zlib';

// Reads the values of an Excel file. Only what the workbook of the association needs: no formulas, no styles, no writing.

/** A date is a number here, see `dayOf`. */
export type Cell = string | number;
/** By row number and column number, both as in Excel (column A is 1). Empty cells are left out. */
export type Sheet = Map<number, Map<number, Cell>>;

export class NotAWorkbook extends Error {}

const LARGEST = 80 * 1024 * 1024; // one unpacked part; the workbook has sheets of 10 MB

/** The parts of the zip file, unpacked only when asked for. */
function parts(zip: Buffer) {
  const end = zip.lastIndexOf(Buffer.from('PK\x05\x06', 'latin1'));
  if (end < 0) throw new NotAWorkbook();
  const found = new Map<string, () => string>();
  let at = zip.readUInt32LE(end + 16);
  for (let left = zip.readUInt16LE(end + 10); left > 0; left--) {
    const [method, size, name, extra, comment, start] = [zip.readUInt16LE(at + 10), zip.readUInt32LE(at + 20), zip.readUInt16LE(at + 28), zip.readUInt16LE(at + 30), zip.readUInt16LE(at + 32), zip.readUInt32LE(at + 42)];
    found.set(zip.toString('utf8', at + 46, at + 46 + name), () => {
      const content = start + 30 + zip.readUInt16LE(start + 26) + zip.readUInt16LE(start + 28);
      const packed = zip.subarray(content, content + size);
      return (method === 0 ? packed : inflateRawSync(packed, { maxOutputLength: LARGEST })).toString('utf8');
    });
    at += 46 + name + extra + comment;
  }
  return (name: string) => {
    const part = found.get(name);
    if (!part) throw new NotAWorkbook();
    return part();
  };
}

const SIGNS: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const plainText = (xml: string) => xml.replace(/&(?:#x([\da-f]+)|#(\d+)|(\w+));/gi, (all, hex, number, name) => (hex ? String.fromCodePoint(parseInt(hex, 16)) : number ? String.fromCodePoint(Number(number)) : SIGNS[name] ?? all));
const texts = (xml: string) => [...xml.matchAll(/<t(?:\s[^>]*)?>([^<]*)<\/t>/g)].map(([, text]) => plainText(text)).join('');
const attribute = (tag: string, name: string) => plainText(new RegExp(`(?:^|\\s)${name}="([^"]*)"`).exec(tag)?.[1] ?? '');
const column = (letters: string) => [...letters].reduce((total, letter) => total * 26 + letter.charCodeAt(0) - 64, 0);

function readSheet(xml: string, shared: string[]): Sheet {
  const sheet: Sheet = new Map();
  for (const [, tag, content] of xml.matchAll(/<c (?:([^>]*?)\/>|([^>]*)>(.*?)<\/c>)/gs).map(([all, empty, full, inside]) => [all, full ?? empty, inside])) {
    if (!content) continue;
    const [, letters, row] = /^([A-Z]+)(\d+)$/.exec(attribute(tag, 'r')) ?? [];
    const [type, raw] = [attribute(tag, 't'), /<v[^>]*>([^<]*)<\/v>/.exec(content)?.[1]];
    const value = type === 'inlineStr' ? texts(content) : raw === undefined ? '' : type === 's' ? shared[Number(raw)] ?? '' : type ? plainText(raw) : Number(raw);
    const cell = typeof value === 'string' ? value.trim() : value;
    if (!letters || cell === '' || Number.isNaN(cell)) continue;
    if (!sheet.has(Number(row))) sheet.set(Number(row), new Map());
    sheet.get(Number(row))!.set(column(letters), cell);
  }
  return sheet;
}

/** The sheets by name. Those with another name are not read at all. */
export function readWorkbook(file: Buffer, names: string[]): Map<string, Sheet> {
  try {
    const part = parts(file);
    const [book, links] = [part('xl/workbook.xml'), part('xl/_rels/workbook.xml.rels')];
    const targets = new Map([...links.matchAll(/<Relationship\s([^>]*)>/g)].map(([, tag]) => [attribute(tag, 'Id'), attribute(tag, 'Target')]));
    const shared = links.includes('sharedStrings') ? [...part('xl/sharedStrings.xml').matchAll(/<si>(.*?)<\/si>/gs)].map(([, xml]) => texts(xml)) : [];
    return new Map([...book.matchAll(/<sheet\s([^>]*)>/g)].flatMap(([, tag]) => {
      const [name, target] = [attribute(tag, 'name'), targets.get(attribute(tag, 'r:id'))];
      return names.includes(name) && target ? [[name, readSheet(part(target.startsWith('/') ? target.slice(1) : `xl/${target}`), shared)] as const] : [];
    }));
  } catch {
    throw new NotAWorkbook(); // whatever is wrong with it, the answer is the same
  }
}

/** Excel counts the days from 30 December 1899. */
export const dayOf = (cell: Cell | undefined) => (typeof cell === 'number' && cell > 1 && cell < 80_000 ? new Date(Date.UTC(1899, 11, 30) + Math.floor(cell) * 86_400_000).toISOString().slice(0, 10) : null);
