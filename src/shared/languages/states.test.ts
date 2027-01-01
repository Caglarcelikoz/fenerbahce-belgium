import { expect, it } from 'vitest';
import { textStates } from './states';

it('tells how far each language is', () => {
  expect(textStates({ title: { tr: 'Haber', nl: 'Nieuws', fr: ' ' }, state: { tr: 'published', nl: 'draft', fr: 'draft' } })).toEqual([['tr', 'published'], ['nl', 'draft'], ['fr', 'missing'], ['en', 'missing']]);
  expect(textStates({}).every(([, state]) => state === 'missing')).toBe(true);
});
