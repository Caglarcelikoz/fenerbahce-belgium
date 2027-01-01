import { expect, it } from 'vitest';
import { isSilent } from './source-state';

const now = new Date('2027-01-05T12:00:00Z');

it.each([
  ['switched off', { active: false, checkedAt: '2027-01-05T10:00Z', succeededAt: '2027-01-01T10:00Z' }, false],
  ['last try went well', { active: true, checkedAt: '2027-01-01T10:00:00Z', succeededAt: '2027-01-01T10:00:02Z' }, false],
  ['failing for a day', { active: true, checkedAt: '2027-01-05T10:00:00Z', succeededAt: '2027-01-04T10:00:00Z' }, false],
  ['failing for three days', { active: true, checkedAt: '2027-01-05T10:00:00Z', succeededAt: '2027-01-02T10:00:00Z' }, true],
  ['never worked', { active: true, checkedAt: '2027-01-05T10:00:00Z', createdAt: '2027-01-02T10:00:00Z' }, true],
])('warns only when needed: %s', (_, source, warns) => expect(isSilent(source, now)).toBe(warns));
