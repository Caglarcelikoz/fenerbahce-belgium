import { expect, it } from 'vitest';
import { memberStatus, memberStatuses } from '@/shared/members/status';
import { settle } from '@/shared/payments/rules';
import { seedBoardUser, seedMembers } from './data';

it('has a member in every status', () => {
  const validUntil = ({ paid, parts }: ReturnType<typeof seedMembers>[number]) =>
    paid.reduce<string | undefined>((end, day, i) => settle([{ amount: parts?.[i] ?? 50, expected: 50, paidOn: day, confirmedOn: day }], end).period?.endsOn ?? end, undefined);
  const found = new Set(seedMembers().map((member) => memberStatus({ ...member, validUntil: validUntil(member) })));
  expect([...found].sort()).toEqual([...memberStatuses].sort());
});

it('uses an address that can never belong to a person', () => expect(seedBoardUser.email).toMatch(/@example\.com$/));
