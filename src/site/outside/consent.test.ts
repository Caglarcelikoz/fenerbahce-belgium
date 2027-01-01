import { expect, it } from 'vitest';
import { DAYS, valid } from './consent';

const now = Date.parse('2027-01-01T12:00:00Z');
const day = 86_400_000;

it('keeps a choice for the agreed time and no longer', () => {
  const until = now + DAYS * day;
  const saved = JSON.stringify({ maps: until });
  expect(valid(saved, now)).toEqual({ maps: until });
  expect(valid(saved, until - 1)).toEqual({ maps: until });
  expect(valid(saved, until)).toEqual({});
});

it.each([[null], ['no json'], ['null'], ['[]'], ['{"maps":true}'], [`{"maps":${now + (DAYS + 1) * day}}`], [`{"other":${now + day}}`]])('takes %s as no', (saved) => expect(valid(saved, now)).toEqual({}));
