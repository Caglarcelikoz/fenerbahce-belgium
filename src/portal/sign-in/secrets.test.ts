import { beforeAll, expect, it } from 'vitest';
import { fingerprint, newCode, newRecoveryCode, tidy } from './secrets';

beforeAll(() => { process.env.PAYLOAD_SECRET = 'only-for-tests'; });

it('makes codes of six digits, also when they start with zero', () => {
  const codes = Array.from({ length: 5000 }, newCode);
  expect(codes.every((code) => /^\d{6}$/.test(code))).toBe(true);
  expect(codes.some((code) => code.startsWith('0'))).toBe(true);
});

it('makes recovery codes that are easy to copy, and reads them back in any notation', () => {
  const code = newRecoveryCode();
  expect(code).toMatch(/^[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/);
  expect(tidy(` ${code.toLowerCase().replace('-', ' ')} `)).toBe(code.replaceAll('-', ''));
});

it('gives the same text another fingerprint for another purpose', () => {
  expect(fingerprint('code', '123456')).toBe(fingerprint('code', '123456'));
  expect(fingerprint('code', '123456')).not.toBe(fingerprint('recovery', '123456'));
});
