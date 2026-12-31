import { beforeAll, expect, it } from 'vitest';
import { fingerprint, newCode, tidy } from './secrets';

beforeAll(() => { process.env.PAYLOAD_SECRET = 'only-for-tests'; });

it('makes codes of six digits, also when they start with zero', () => {
  const codes = Array.from({ length: 5000 }, newCode);
  expect(codes.every((code) => /^\d{6}$/.test(code))).toBe(true);
  expect(codes.some((code) => code.startsWith('0'))).toBe(true);
});

it('reads a code in any notation', () => {
  expect(tidy(' 012 3-45 ')).toBe('012345');
});

it('gives the same text another fingerprint for another purpose', () => {
  expect(fingerprint('code', '123456')).toBe(fingerprint('code', '123456'));
  expect(fingerprint('code', '123456')).not.toBe(fingerprint('browser', '123456'));
});
