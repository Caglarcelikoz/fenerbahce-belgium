import { createHmac } from 'node:crypto';
import { env } from '@/shared/env';
import { same } from '@/shared/gate';
import { type Language, MAIN } from '@/shared/languages/languages';

// The secret link to one's own registration. It follows from our secret key, so nothing has to be kept. It is not what the
// QR code holds: whoever photographs a code at the door cannot cancel with it.

const seal = (registration: number) => createHmac('sha256', env.payloadSecret).update(`event-registration:${registration}`).digest().subarray(0, 16).toString('base64url');

export const registrationPath = (registration: number, language?: Language | null) => `/${language ?? MAIN}/kayit/${registration}-${seal(registration)}`;
export const registrationLink = (registration: number, language?: Language | null) => new URL(registrationPath(registration, language), env.siteUrl).href;

export function registrationOf(code: string) {
  const [, id, given] = /^([1-9]\d{0,8})-([\w-]{22})$/.exec(code) ?? [];
  return id && same(given, seal(Number(id))) ? Number(id) : null;
}
