import { expect, it, vi } from 'vitest';
import { pageMetadata } from './metadata';

vi.stubEnv('SITE_URL', 'https://example.com');
const page = { path: '/a', title: 't', description: 'd', siteName: 's' };

it('links the real translations to each other', () => {
  expect(pageMetadata({ ...page, language: 'nl', languages: ['tr', 'nl'] }).alternates).toEqual({
    canonical: 'https://example.com/nl/a',
    languages: { tr: 'https://example.com/tr/a', nl: 'https://example.com/nl/a', 'x-default': 'https://example.com/tr/a' },
  });
});

it('sends a page without translation to the Turkish one', () => {
  expect(pageMetadata({ ...page, path: '/', language: 'fr', languages: ['tr', 'nl'] }).alternates).toEqual({ canonical: 'https://example.com/tr', languages: undefined });
});
