import { createLocalReq, type Payload, type PayloadRequest, type TypedUser, type Where } from 'payload';
import type { Payment } from '@/payload-types';
import { welcome } from '@/shared/applications/welcome';
import { log } from '@/shared/collections/log-entries';
import { dateText } from '@/shared/members/labels';
import { storedDay, today } from '@/shared/members/periods';
import { addPeriod, alone, lastPeriod, removeLastPeriod, together } from '@/shared/members/register';
import { dayInBelgium } from '@/shared/members/status';
import { queueMessage } from '@/shared/messages/send';
import type { Method } from './labels';
import { dropReminders } from './reminders';
import { confirmationDay, feeOn, settle } from './rules';

// The only place where a payment is made or reversed. Each does everything or nothing, one at a time.

export const REFUSALS = {
  'no-member': 'Üye bulunamadı.',
  removed: 'Bu kişi üyelikten çıkarılmış. Önce üyeliğe geri al.',
  exempt: 'Çocuk üyeler aidattan muaftır. Artık çocuk değilse önce aidat türünü değiştir.',
  'no-fee': 'Bu tarih ve aidat türü için tutar girilmemiş. Önce aidat tutarlarını tamamla.',
  future: 'Ödeme tarihi bugünden sonra olamaz.',
  same: 'Aynı gün aynı tutarda bir ödeme zaten kayıtlı. Bu gerçekten ikinci bir ödemeyse kutuyu işaretle.',
  'no-payment': 'Ödeme bulunamadı.',
  reversed: 'Bu ödeme zaten geri alınmış.',
  'newer-first': 'Bu ödemeden sonra başlayan bir dönem var. Önce daha yeni ödemeyi geri al.',
} as const;

export class PaymentRefused extends Error {
  constructor(readonly reason: keyof typeof REFUSALS) {
    super(reason);
  }
}

/** One entry in the log for the whole change, about the member. */
const changeBy = (payload: Payload, by?: TypedUser) => createLocalReq({ user: by, context: { logAs: false } }, payload);

const openOf = (memberId: number): Where => ({ and: [{ member: { equals: memberId } }, { reversedOn: { exists: false } }, { period: { exists: false } }] });
const asPart = ({ amount, expected, paidOn, confirmedOn }: Payment) => ({ amount, expected, paidOn: dayInBelgium(paidOn), confirmedOn: dayInBelgium(confirmedOn) });

/** Turns the open payments of this member into a period, if together they are enough. */
async function settleOpen(payload: Payload, memberId: number, req: PayloadRequest) {
  const { docs: open } = await payload.find({ collection: 'payments', where: openOf(memberId), sort: 'id', pagination: false, depth: 0, req });
  const member = await payload.findByID({ collection: 'members', id: memberId, depth: 0, req });
  const { period, support, missing } = settle(open.map(asPart), member.validUntil && dayInBelgium(member.validUntil));
  const added = period && (await addPeriod(payload, memberId, period.startsOn, req));
  for (const [i, { id }] of open.entries()) await payload.update({ collection: 'payments', id, data: { period: added?.id ?? null, support: support[i] }, req });
  await dropReminders(payload, memberId, req);
  return { period: added, missing };
}

type NewPayment = {
  memberId: number;
  amount: number;
  paidOn: string;
  method: Method;
  /** The board says that this really is a second payment of the same amount on the same day. */
  second?: boolean;
  /** Only for fictional data and tests. */
  confirmedOn?: string;
};

/** The board confirms that money came in. The first full fee makes someone a member; see `rules.ts` for the rest. */
export async function recordPayment(payload: Payload, { memberId, amount, paidOn, method, second, confirmedOn }: NewPayment, by?: TypedUser) {
  const req = await changeBy(payload, by);
  return together(req, async () => {
    await alone(payload, req);
    const member = await payload.findByID({ collection: 'members', id: memberId, depth: 0, disableErrors: true, req });
    if (!member) throw new PaymentRefused('no-member');
    if (member.deactivatedOn) throw new PaymentRefused('removed');
    if (member.feeType === 'child') throw new PaymentRefused('exempt');
    if (paidOn > today()) throw new PaymentRefused('future');
    const { docs: years } = await payload.find({ collection: 'fees', pagination: false, depth: 0, req });
    const expected = feeOn(years, member.feeType, paidOn);
    if (expected === null) throw new PaymentRefused('no-fee');

    const { docs: earlier } = await payload.find({ collection: 'payments', where: { member: { equals: memberId } }, pagination: false, depth: 0, req });
    if (!second && earlier.some((payment) => !payment.reversedOn && payment.amount === amount && dayInBelgium(payment.paidOn) === paidOn)) throw new PaymentRefused('same');
    const reversed = member.validUntil ? [] : earlier.filter(({ reversedOn }) => reversedOn).map((payment) => dayInBelgium(payment.confirmedOn));

    const { id } = await payload.create({
      collection: 'payments',
      data: {
        member: memberId, amount, expected, feeType: member.feeType, support: 0, method, paidOn: storedDay(paidOn),
        confirmedOn: storedDay(confirmedOn ?? confirmationDay(paidOn, reversed, today())), confirmedBy: by?.collection === 'board-users' ? by.id : null,
      },
      req,
    });
    const outcome = await settleOpen(payload, memberId, req);
    if (outcome.period) await welcome(payload, req, memberId, outcome.period.memberNumber);
    if (by && outcome.period && member.validUntil && outcome.period.endsOn >= today()) {
      await queueMessage(payload, {
        message: 'renewed', cause: `${memberId}:${outcome.period.endsOn}`, req, // a payment that is corrected does not say it twice
        to: { name: `${member.firstName} ${member.lastName}`, email: member.email, phone: member.phone, language: member.language, member: memberId },
        values: { ad: member.firstName, tarih: dateText(outcome.period.endsOn) },
      });
    }
    if (by) await log(req, { action: 'payment-confirmed', collection: 'members', record: String(memberId) });
    return { id, ...outcome };
  });
}

/** Undoes a mistake. The payment stays visible with the reason, and the rest of the money is counted again. */
export async function reversePayment(payload: Payload, paymentId: number, reason: string, by?: TypedUser) {
  const req = await changeBy(payload, by);
  return together(req, async () => {
    await alone(payload, req);
    const payment = await payload.findByID({ collection: 'payments', id: paymentId, depth: 0, disableErrors: true, req });
    if (!payment) throw new PaymentRefused('no-payment');
    if (payment.reversedOn) throw new PaymentRefused('reversed');
    const memberId = payment.member as number;
    const periodId = payment.period as number | null;
    if (periodId) {
      if ((await lastPeriod(payload, memberId, req))?.id !== periodId) throw new PaymentRefused('newer-first');
      await payload.update({ collection: 'payments', where: { period: { equals: periodId } }, data: { period: null, support: 0 }, req });
      await removeLastPeriod(payload, memberId, periodId, req);
    }
    await payload.update({
      collection: 'payments', id: paymentId, req,
      data: { period: null, support: 0, reversedOn: storedDay(today()), reversedBy: by?.collection === 'board-users' ? by.id : null, reversalReason: reason },
    });
    const outcome = await settleOpen(payload, memberId, req);
    if (by) await log(req, { action: 'payment-reversed', collection: 'members', record: String(memberId) });
    return { memberId, ...outcome };
  });
}
