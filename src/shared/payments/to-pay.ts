import type { Payload, PayloadRequest } from 'payload';
import { readAll } from '@/shared/database';
import { nextPeriod, type Period, today } from '@/shared/members/periods';
import { dayInBelgium, memberStatus } from '@/shared/members/status';
import type { Transfer } from './bank-qr';
import { dueState } from './due';
import { feeReference } from './reference';
import { feeOn, minus, sum } from './rules';

/** What someone sees on their payment page. Holds no name, number or contact data: the page does not need them. */
export type ToPay =
  | { state: 'paid'; validUntil: string }
  | { state: 'exempt' }
  /** The board still has to fill in the account or the amount. */
  | { state: 'not-ready' }
  | {
      state: 'pay';
      transfer: Transfer;
      /** What came in already, when it was less than the fee. */
      received: number;
      /** The last day of the present or last period. Null before the first one. */
      validUntil: string | null;
      lapsed: boolean;
      /** What a payment in time gives. Null when the period starts on the day of payment or confirmation. */
      period: Period | null;
    };

/** Null for someone who does not exist or was removed. */
export async function toPay(payload: Payload, memberId: number, req?: PayloadRequest): Promise<ToPay | null> {
  const member = await payload.findByID({ collection: 'members', id: memberId, depth: 0, disableErrors: true, req, select: { validUntil: true, deactivatedOn: true, feeType: true } });
  if (!member || member.deactivatedOn) return null;
  if (member.feeType === 'child') return { state: 'exempt' };
  const [{ docs: open }, { totalDocs: periods }, { docs: years }, account] = await readAll(
    req,
    () => payload.find({ collection: 'payments', where: { and: [{ member: { equals: memberId } }, { reversedOn: { exists: false } }, { period: { exists: false } }] }, sort: 'id', pagination: false, depth: 0, req }),
    () => payload.count({ collection: 'membership-periods', where: { member: { equals: memberId } }, req }),
    () => payload.find({ collection: 'fees', pagination: false, depth: 0, req }),
    () => payload.findGlobal({ slug: 'payment-details', depth: 0, req }),
  );
  const validUntil = member.validUntil ? dayInBelgium(member.validUntil) : null;
  const state = memberStatus(member);
  if (!open.length && validUntil && !dueState({ ...member, state })) return { state: 'paid', validUntil };

  const fee = open[0]?.expected ?? feeOn(years, member.feeType, today());
  if (!fee || !account.iban || !account.accountName) return { state: 'not-ready' };
  const received = sum(open.map(({ amount }) => amount));
  return {
    state: 'pay', received, validUntil, lapsed: state === 'lapsed', period: validUntil && state === 'active' ? nextPeriod(today(), validUntil) : null,
    transfer: { name: account.accountName, iban: account.iban, amount: minus(fee, received), reference: feeReference(memberId, periods + 1) },
  };
}
