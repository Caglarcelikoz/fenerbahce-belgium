import { createHmac, randomBytes, randomInt } from 'node:crypto';
import { env } from '@/shared/env';

export const newToken = () => randomBytes(32).toString('base64url');

export const newCode = () => randomInt(1_000_000).toString().padStart(6, '0');

/** People type spaces and dashes. */
export const tidy = (typed: string) => typed.replace(/[\s-]/g, '');

/** What we store in place of a secret. Useless without the key of the server. */
export const fingerprint = (kind: 'browser' | 'code' | 'remembered' | 'member-code' | 'member-link' | 'member-session' | 'address' | 'source' | 'reference' | 'missing' | 'activation', value: string) =>
  createHmac('sha256', env.payloadSecret).update(`${kind}:${value}`).digest('hex');
