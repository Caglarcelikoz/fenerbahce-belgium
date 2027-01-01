import { createHmac } from 'node:crypto';
import { env } from '@/shared/env';
import { same } from '@/shared/gate';
import type { Language } from '@/shared/languages/languages';

// The site does not know who is signed in on the portal, so a preview opens with a link that works for a day.

const DAY = 86_400_000;
const KINDS = { h: 'news', s: 'pages', e: 'events' } as const;
export type Previewed = (typeof KINDS)[keyof typeof KINDS];
const LETTERS = Object.fromEntries(Object.entries(KINDS).map(([letter, kind]) => [kind, letter])) as Record<Previewed, string>;
const seal = (kind: Previewed, id: number, until: number) => createHmac('sha256', env.payloadSecret).update(`preview:${kind}:${id}:${until}`).digest().subarray(0, 16).toString('base64url');

export function previewLink(kind: Previewed, id: number, language: Language, now = Date.now()) {
  const until = now + DAY;
  return new URL(`/${language}/onizleme/${LETTERS[kind]}${id}-${until}-${seal(kind, id, until)}`, env.siteUrl).href;
}

export function previewOf(code: string, now = Date.now()) {
  const [, letter, id, until, given] = /^([hse])([1-9]\d{0,8})-(\d{13})-([\w-]{22})$/.exec(code) ?? [];
  if (!letter) return null;
  const kind = KINDS[letter as keyof typeof KINDS];
  return Number(until) > now && same(given, seal(kind, Number(id), Number(until))) ? { kind, id: Number(id) } : null;
}
