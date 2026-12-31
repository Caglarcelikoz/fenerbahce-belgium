import type { MemberStatus } from '@/shared/members/status';
import { dayInBelgium } from '@/shared/members/status';

/** How long before the end someone shows up as "has to pay". */
export const SOON_DAYS = 60;
export const DUE_STATES = { 'awaiting-payment': 'Ödeme bekliyor', lapsed: 'Süresi doldu', soon: `${SOON_DAYS} gün içinde bitiyor` } as const;
export type DueState = keyof typeof DUE_STATES;

/** Whether this member has to pay now or soon. */
export function dueState(member: { state: MemberStatus; validUntil?: string | null; feeType?: string | null }, now = new Date()): DueState | null {
  if (member.state === 'awaiting-payment' || member.state === 'lapsed') return member.state;
  if (member.state !== 'active' || member.feeType === 'child' || !member.validUntil) return null;
  return dayInBelgium(member.validUntil) <= dayInBelgium(new Date(now.getTime() + SOON_DAYS * 86_400_000)) ? 'soon' : null;
}
