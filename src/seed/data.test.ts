import { expect, it } from 'vitest';
import { memberStatus, memberStatuses } from '@/shared/members/status';
import { seedBoardUser, seedMembers } from './data';

it('has a member in every status', () => {
  const found = new Set(seedMembers().map((member) => memberStatus(member)));
  expect([...found].sort()).toEqual([...memberStatuses].sort());
});

it('gives every member number once', () => {
  const numbers = seedMembers().flatMap((member) => member.memberNumber ?? []);
  expect(new Set(numbers).size).toBe(numbers.length);
});

it('uses an address that can never belong to a person', () => expect(seedBoardUser.email).toMatch(/@example\.com$/));
