import { createHmac } from 'node:crypto';
import { env } from '@/shared/env';
import { same } from '@/shared/gate';
import { type Language, MAIN } from '@/shared/languages/languages';

// The secret link to someone's own payment page. The code follows from our secret key (128 bits), so nothing has to be kept
// and it stays the same for every reminder. With another PAYLOAD_SECRET the old links stop working.

const seal = (memberId: number) => createHmac('sha256', env.payloadSecret).update(`payment-page:${memberId}`).digest().subarray(0, 16).toString('base64url');

export const payCode = (memberId: number) => `${memberId}-${seal(memberId)}`;
export const payLink = (memberId: number, language?: Language | null) => new URL(`/${language ?? MAIN}/odeme/${payCode(memberId)}`, env.siteUrl).href;

/** Whose page this is, or null when the code is not right. */
export function memberOfPayCode(code: string) {
  const [, id, given] = /^([1-9]\d{0,8})-([\w-]{22})$/.exec(code) ?? [];
  return id && same(given, seal(Number(id))) ? Number(id) : null;
}
