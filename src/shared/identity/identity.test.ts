import { afterEach, expect, it, vi } from 'vitest';
import { readNumber, showNumber } from './numbers';
import { identityIsOpen, seal, unseal } from './seal';

afterEach(() => vi.unstubAllEnvs());

// Invented: 1 January 1990 and 2005, number 001; and the example number that Turkish test systems use.
it('checks the numbers', () => {
  const old = `900101001${String(97 - (900101001 % 97)).padStart(2, '0')}`;
  expect(readNumber('belgian-number', showNumber('belgian-number', old))).toBe(old);
  const young = `050101001${String(97 - (2050101001 % 97)).padStart(2, '0')}`;
  expect(readNumber('belgian-number', young)).toBe(young);
  expect(readNumber('tc-number', '100 000 001 46')).toBe('10000000146');
  for (const wrong of ['', '1', '10000000147', '00000000000', 'abcdefghijk', '100000001460']) expect(readNumber('tc-number', wrong), wrong).toBeNull();
  expect(readNumber('belgian-number', '10000000146')).toBeNull();
  expect(showNumber('belgian-number', '90010100199')).toBe('90.01.01-001.99');
});

it('seals a number so that only its owner opens it', () => {
  const sealed = seal('10000000146', '7:tc-number');
  expect(sealed).not.toContain('10000000146');
  expect(seal('10000000146', '7:tc-number')).not.toBe(sealed);
  expect(unseal(sealed, '7:tc-number')).toBe('10000000146');
  expect(() => unseal(sealed, '8:tc-number')).toThrow();
  expect(() => unseal(sealed.slice(0, -2) + 'AA', '7:tc-number')).toThrow();
});

it('stays closed online until there is a key', () => {
  vi.stubEnv('VERCEL', '1');
  vi.stubEnv('IDENTITY_KEY', 'short');
  expect(identityIsOpen()).toBe(false);
  expect(() => seal('1', '1')).toThrow('IDENTITY_KEY');
  vi.stubEnv('IDENTITY_KEY', 'x'.repeat(32));
  expect(identityIsOpen()).toBe(true);
});
