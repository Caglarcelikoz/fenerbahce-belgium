import { expect, it, vi } from 'vitest';

vi.mock('@/shared/env', () => ({ env: { payloadSecret: 'test', siteUrl: 'https://example.com' } }));
const { newsIdOf, newsPath } = await import('./news');
const { previewLink, previewOf } = await import('@/shared/preview');

it('makes a readable address in which only the number counts', () => {
  expect(newsPath(7, 'Şampiyonluk gecesi: IĞDIR’dan İzmir’e!')).toBe('/haber/7-sampiyonluk-gecesi-igdir-dan-izmir-e');
  expect(newsPath(7, '!!!')).toBe('/haber/7');
  expect(newsIdOf('7-baska-bir-baslik')).toBe(7);
  for (const wrong of ['0-a', 'a-7', '7a', '', '-7']) expect(newsIdOf(wrong)).toBeNull();
});

it('opens a preview for a day, and only the right one', () => {
  const now = Date.parse('2027-01-01T12:00:00Z');
  const code = new URL(previewLink('news', 7, 'nl', now)).pathname.split('/').at(-1)!;
  expect(previewOf(code, now)).toEqual({ kind: 'news', id: 7 });
  expect(previewOf(code, now + 25 * 3_600_000)).toBeNull();
  expect(previewOf(code.replace(/^h7/, 'h8'), now)).toBeNull();
  expect(previewOf(code.replace(/^h/, 's'), now)).toBeNull(); // a page with the same number
  expect(previewOf('h7', now)).toBeNull();
});
