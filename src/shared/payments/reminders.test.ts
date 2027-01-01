import { expect, it, vi } from 'vitest';

vi.mock('@/shared/env', () => ({ env: {} }));
const { reminderFor } = await import('./reminders');

const rules = { firstDays: 60, secondDays: 30 };
const member = { validUntil: '2027-06-30T12:00:00.000Z', feeType: 'standard', deactivatedOn: null } as const;
const on = (day: string, more = {}) => reminderFor({ ...member, ...more }, rules, new Date(day));

it('follows the clock: first, second, and nothing after the last day', () => {
  expect(on('2027-04-30T10:00:00Z')).toBeNull(); // 61 days
  expect(on('2027-05-01T10:00:00Z')).toBe('first');
  expect(on('2027-05-30T10:00:00Z')).toBe('first');
  expect(on('2027-05-31T10:00:00Z')).toBe('second');
  expect(on('2027-06-30T21:59:00Z')).toBe('second'); // the last day counts until midnight in Belgium
  expect(on('2027-06-30T22:01:00Z')).toBeNull();
});

it('counts days in Belgium, also when the clock changes', () => {
  expect(on('2027-04-30T22:30:00Z')).toBe('first'); // already 1 May there
  expect(on('2027-02-28T12:00:00Z', { validUntil: '2027-03-31T12:00:00.000Z' })).toBe('first');
  expect(on('2027-03-01T12:00:00Z', { validUntil: '2027-03-31T12:00:00.000Z' })).toBe('second');
});

it('follows the days of the board', () =>
  expect(reminderFor(member, { firstDays: 45, secondDays: 7 }, new Date('2027-05-31T10:00:00Z'))).toBe('first'));

it('leaves out who is exempt, removed or never paid, and who renewed', () => {
  const day = '2027-06-20T10:00:00Z';
  for (const more of [{ feeType: 'child' }, { deactivatedOn: '2027-06-01T12:00:00.000Z' }, { validUntil: null }, { validUntil: '2028-06-30T12:00:00.000Z' }]) expect(on(day, more)).toBeNull();
});
