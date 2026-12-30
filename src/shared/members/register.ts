import { sql } from '@payloadcms/db-postgres';
import { commitTransaction, createLocalReq, initTransaction, killTransaction, type Payload, type PayloadRequest, type TypedUser } from 'payload';
import { databaseOf } from '@/shared/database';
import { nextPeriod, storedDay, today } from './periods';
import { dayInBelgium } from './status';

/** Everything or nothing. Joins the change that is already going on in `req`, if there is one. */
async function together<Result>(req: PayloadRequest, work: () => Promise<Result>) {
  const own = await initTransaction(req);
  try {
    const result = await work();
    if (own) await commitTransaction(req);
    return result;
  } catch (error) {
    if (own) await killTransaction(req);
    throw error;
  }
}

/** One change of the register at a time, until the change is saved. */
const alone = async (payload: Payload, req: PayloadRequest) => (await databaseOf(payload, req)).execute(sql`SELECT pg_advisory_xact_lock(hashtext('member-register'))`);

/** The next Member Number. Nobody else gets one until this change is saved. */
export async function nextNumber(payload: Payload, req: PayloadRequest) {
  await alone(payload, req);
  // Someone with a number cannot be deleted, so the highest one is always still there.
  const { rows } = await (await databaseOf(payload, req)).execute(sql`SELECT coalesce(max(member_number), 0)::int + 1 AS next FROM members`);
  return Number(rows[0].next);
}

/**
 * What a confirmed payment does: a new Membership Period, and the Member Number with the first one.
 * One at a time, so two confirmations at the same moment never give the same number or the same period.
 */
export async function addPeriod(payload: Payload, memberId: number, paidOn: string, req?: PayloadRequest) {
  const change = req ?? (await createLocalReq({}, payload));
  return together(change, async () => {
    await alone(payload, change);
    const member = await payload.findByID({ collection: 'members', id: memberId, depth: 0, req: change });
    const period = nextPeriod(paidOn, member.validUntil && dayInBelgium(member.validUntil));
    const [startsOn, endsOn] = [storedDay(period.startsOn), storedDay(period.endsOn)];
    await payload.create({ collection: 'membership-periods', data: { member: memberId, startsOn, endsOn }, req: change });
    const memberNumber = member.memberNumber ?? (await nextNumber(payload, change));
    await payload.update({ collection: 'members', id: memberId, data: { validUntil: endsOn, memberNumber }, req: change });
    return { ...period, memberNumber };
  });
}

/** A deliberate board decision. The log says who and when; the reason stays on the member record. */
export async function deactivate(payload: Payload, memberId: number, reason: string, by: TypedUser) {
  const req = await createLocalReq({ user: by, context: { logAs: 'member-deactivated' } }, payload);
  await together(req, async () => {
    await payload.update({ collection: 'members', id: memberId, data: { deactivatedOn: storedDay(today()), deactivationReason: reason }, req });
    // Whoever left gets no reminder that was already in line.
    await payload.delete({ collection: 'sent-messages', where: { and: [{ member: { equals: memberId } }, { message: { equals: 'reminder' } }, { status: { in: ['waiting', 'by-hand'] } }] }, req });
  });
}

/** Undoes it. The period decides again whether the member is active. */
export async function reactivate(payload: Payload, memberId: number, by: TypedUser) {
  const req = await createLocalReq({ user: by, context: { logAs: 'member-reactivated' } }, payload);
  await payload.update({ collection: 'members', id: memberId, data: { deactivatedOn: null, deactivationReason: null }, req });
}
