import { en } from '@payloadcms/translations/languages/en';
import { tr } from '@payloadcms/translations/languages/tr';
import { expect, it } from 'vitest';
import { leftInEnglish } from './payload-turkish';

const flat = (texts: object, path = ''): [string, string][] =>
  Object.entries(texts).flatMap(([key, value]) => (typeof value === 'string' ? [[path + key, value] as [string, string]] : flat(value as object, `${path}${key}:`)));

it('leaves no English text on a CMS screen', () => {
  const turkish = Object.fromEntries([...flat(tr.translations), ...flat(leftInEnglish)]);
  expect(flat(en.translations).filter(([key, text]) => !turkish[key] || turkish[key] === text).map(([key]) => key)).toEqual([]);
});
