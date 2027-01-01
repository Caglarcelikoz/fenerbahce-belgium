import { createHmac } from 'node:crypto';
import { env } from '@/shared/env';
import { same } from '@/shared/gate';
import type { Language } from '@/shared/languages/languages';

// The site does not know who is signed in on the portal, so a preview opens with a link that works for a day.

const DAY = 86_400_000;
const seal = (id: number, until: number) => createHmac('sha256', env.payloadSecret).update(`news-preview:${id}:${until}`).digest().subarray(0, 16).toString('base64url');

export function previewLink(id: number, language: Language, now = Date.now()) {
  const until = now + DAY;
  return new URL(`/${language}/onizleme/${id}-${until}-${seal(id, until)}`, env.siteUrl).href;
}

export function newsOfPreview(code: string, now = Date.now()) {
  const [, id, until, given] = /^([1-9]\d{0,8})-(\d{13})-([\w-]{22})$/.exec(code) ?? [];
  return id && Number(until) > now && same(given, seal(Number(id), Number(until))) ? Number(id) : null;
}
