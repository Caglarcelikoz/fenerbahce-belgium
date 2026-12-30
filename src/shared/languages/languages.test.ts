import { expect, it } from 'vitest';
import { isLanguage, pick, preferredLanguage, translatedInto } from './languages';

it.each([
  ['nl-BE,nl;q=0.9,en;q=0.8', 'nl'], ['fr-BE', 'fr'], ['de-DE,de;q=0.9,en;q=0.5', 'en'], ['en;q=0.4, fr;q=0.9', 'fr'],
  ['de', 'tr'], ['', 'tr'], [null, 'tr'], ['*', 'tr'], ['nl;q=0', 'tr'], ['constructor', 'tr'], ['TR-tr', 'tr'], [';;;,,,q=', 'tr'],
])('chooses for a browser that asks %s: %s', (header, language) => expect(preferredLanguage(header)).toBe(language));

it('knows only our languages', () => expect(['tr', 'de', 'toString'].map(isLanguage)).toEqual([true, false, false]));

it('falls back to Turkish and says so', () => {
  expect(pick({ tr: 'Merhaba', nl: 'Hallo' }, 'nl')).toEqual({ text: 'Hallo', language: 'nl' });
  expect(pick({ tr: 'Merhaba', nl: ' ' }, 'nl')).toEqual({ text: 'Merhaba', language: 'tr' });
  expect(pick({ fr: 'Bonjour' }, 'nl')).toEqual({ text: 'Bonjour', language: 'fr' });
  expect(pick(null, 'nl')).toEqual({ text: '', language: 'nl' });
});

it('counts a language only when every text is translated', () => {
  expect(translatedInto({ tr: 'a', nl: 'b', fr: 'c' }, { tr: 'd', nl: '', fr: 'e' })).toEqual(['tr', 'fr']);
});
