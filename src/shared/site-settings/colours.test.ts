import { expect, it } from 'vitest';
import { COLOURS, contrast, ENOUGH, isColour, pairs } from './colours';

it('measures contrast as WCAG does', () => {
  expect(contrast('#000000', '#FFFFFF')).toBeCloseTo(21);
  expect(contrast('#777777', '#FFFFFF')).toBeCloseTo(4.48, 2);
  expect(contrast('#FFD400', '#FFD400')).toBe(1);
});

it('our own colours are readable', () => {
  for (const { back, text } of pairs(COLOURS)) expect(contrast(back, text)).toBeGreaterThan(ENOUGH);
});

it('accepts only a full colour code', () => {
  expect(['#FFD400', '#ffd400', 'red', '#fff', '#FFD400;}', null].map(isColour)).toEqual([true, true, false, false, false, false]);
});
