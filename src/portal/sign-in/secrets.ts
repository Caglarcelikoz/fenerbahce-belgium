import { createHmac, randomBytes, randomInt } from 'node:crypto';
import { env } from '@/shared/env';

export const newToken = () => randomBytes(32).toString('base64url');

export const newCode = () => randomInt(1_000_000).toString().padStart(6, '0');

// Without letters and digits that look alike.
const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const newRecoveryCode = () =>
  Array.from({ length: 12 }, (_, i) => (i && i % 4 === 0 ? '-' : '') + LETTERS[randomInt(LETTERS.length)]).join('');

/** People type spaces, dashes and small letters. */
export const tidy = (typed: string) => typed.replace(/[\s-]/g, '').toUpperCase();

/** What we store in place of a secret. Useless without the key of the server. */
export const fingerprint = (kind: 'browser' | 'code' | 'recovery', value: string) =>
  createHmac('sha256', env.payloadSecret).update(`${kind}:${value}`).digest('hex');
