import { expect, it } from 'vitest';
import { nextPeriod } from '@/shared/members/periods';
import { memberStatus, memberStatuses } from '@/shared/members/status';
import { seedBoardUser, seedMembers } from './data';

it('has a member in every status', () => {
  const validUntil = (paid: readonly string[]) => paid.reduce<string | undefined>((end, day) => nextPeriod(day, end).endsOn, undefined);
  const found = new Set(seedMembers().map((member) => memberStatus({ ...member, validUntil: validUntil(member.paid) })));
  expect([...found].sort()).toEqual([...memberStatuses].sort());
});

it('uses an address that can never belong to a person', () => expect(seedBoardUser.email).toMatch(/@example\.com$/));
