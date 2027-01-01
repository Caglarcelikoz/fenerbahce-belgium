import jsQR from 'jsqr';
import { describe, expect, it, vi } from 'vitest';
import { transferQr, transferText } from './bank-qr';
import { ibanText, isBankName, isIban } from './iban';
import { memberOfPayCode, payCode, payLink } from './pay-link';
import { eventReference, feeReference, readFeeReference } from './reference';

vi.stubEnv('PAYLOAD_SECRET', 'only-for-tests');
vi.stubEnv('SITE_URL', 'http://localhost');

describe('the structured reference', () => {
  it('keeps events apart from fees', () => {
    const digits = eventReference(12).replace(/\D/g, '');
    expect(digits).toMatch(/^2000000012\d\d$/);
    expect(Number(digits.slice(0, 10)) % 97 || 97).toBe(Number(digits.slice(10)));
    expect(readFeeReference(eventReference(12))).toBeNull();
  });
  it('has the check number that Belgian banks expect', () => {
    expect(feeReference(12, 1)).toBe('+++100/0012/00107+++');
    for (let member = 1; member < 400; member++) {
      const digits = feeReference(member, 1 + (member % 30)).replace(/\D/g, '');
      expect(Number(digits.slice(0, 10)) % 97 || 97).toBe(Number(digits.slice(10)));
    }
  });
  it('writes 97 when nothing is left over', () => {
    const last = Array.from({ length: 200 }, (_, i) => feeReference(i + 1, 1)).filter((reference) => reference.endsWith('97+++'));
    expect(last.length).toBeGreaterThan(0);
    for (const reference of last) expect(Number(reference.replace(/\D/g, '').slice(0, 10)) % 97).toBe(0);
  });
  it('is different for every member and period', () => {
    const all = Array.from({ length: 300 }, (_, member) => Array.from({ length: 20 }, (_, period) => feeReference(member + 1, period + 1))).flat();
    expect(new Set(all).size).toBe(6000);
  });
  it('is read back the way a bank writes it, and one wrong digit is noticed', () => {
    const reference = feeReference(4321, 7);
    const digits = reference.replace(/\D/g, '');
    for (const typed of [reference, digits, reference.replaceAll('+', '*'), ` ${digits.slice(0, 3)} ${digits.slice(3)} `]) expect(readFeeReference(typed)).toEqual({ memberId: 4321, period: 7 });
    for (let i = 0; i < 12; i++) expect(readFeeReference(digits.slice(0, i) + ((Number(digits[i]) + 1) % 10) + digits.slice(i + 1))).toBeNull();
    for (const other of ['', 'Deniz', '12', `${digits}1`, `BFBD ${digits}`]) expect(readFeeReference(other)).toBeNull();
  });
  it('refuses what does not fit', () => {
    for (const [member, period] of [[0, 1], [1_000_000, 1], [1, 0], [1, 1000], [1.5, 1]]) expect(() => feeReference(member, period)).toThrow();
  });
});

it('knows a wrong account number', () => {
  for (const right of ['BE68 5390 0754 7034', 'be68539007547034', 'NL91 ABNA 0417 1643 00']) expect(isIban(right)).toBe(true);
  for (const wrong of ['', 'BE68 5390 0754 7035', 'BE86 5390 0754 7034', 'BE68 5390 0754 703', '539-0075470-34']) expect(isIban(wrong)).toBe(false);
  expect(ibanText('be68539007547034')).toBe('BE68 5390 0754 7034');
});

it('takes only the letters that every bank knows', () => {
  expect(isBankName('BELCIKA FENERBAHCELILER DERNEGI ASBL')).toBe(true);
  for (const wrong of ['', ' ', 'Derneği', 'BELÇİKA', 'A & B', 'A'.repeat(71)]) expect(isBankName(wrong)).toBe(false);
});

describe('the QR code for a banking app', () => {
  const transfer = { name: 'BELCIKA FENERBAHCELILER DERNEGI ASBL', iban: 'BE68 5390 0754 7034', amount: 80.5, reference: feeReference(12, 1) };
  it('holds the fields in the agreed order', () =>
    expect(transferText(transfer).split('\n')).toEqual(['BCD', '002', '1', 'SCT', '', 'BELCIKA FENERBAHCELILER DERNEGI ASBL', 'BE68539007547034', 'EUR80.50', '', '+++100/0012/00107+++']));
  it('gives the same text back when another program reads the picture', () => {
    const { size, path } = transferQr(transfer);
    const dark = new Set([...path.matchAll(/M(\d+) (\d+)/g)].map(([, x, y]) => `${x},${y}`));
    const [scale, width] = [4, size * 4];
    const pixels = Uint8ClampedArray.from({ length: width * width * 4 }, (_, i) => {
      const pixel = Math.floor(i / 4);
      return i % 4 < 3 && dark.has(`${Math.floor((pixel % width) / scale)},${Math.floor(pixel / width / scale)}`) ? 0 : 255;
    });
    const found = jsQR(pixels, width, width);
    expect(Buffer.from(found!.binaryData).toString('utf8')).toBe(transferText(transfer));
    expect(size - 8).toBeLessThanOrEqual(69); // version 13 at most
  });
});

describe('the link to a payment page', () => {
  it('opens for its own member only', () => {
    expect(memberOfPayCode(payCode(12))).toBe(12);
    expect(memberOfPayCode(payCode(12).replace('12-', '13-'))).toBeNull();
    for (const wrong of ['12', '12-', `12-${'A'.repeat(22)}`, `012${payCode(12).slice(2)}`, '%', '../12']) expect(memberOfPayCode(wrong)).toBeNull();
    expect(payLink(12, 'nl')).toBe(`http://localhost/nl/odeme/${payCode(12)}`);
    expect(payLink(12)).toContain('/tr/odeme/');
  });
});
