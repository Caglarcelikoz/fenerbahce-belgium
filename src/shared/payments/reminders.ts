import { sql } from '@payloadcms/db-postgres';
import type { Payload, PayloadRequest } from 'payload';
import type { Member } from '@/payload-types';
import { dateText } from '@/shared/members/labels';
import { dayInBelgium, memberStatus } from '@/shared/members/status';
import { mayReceive, queueMessage } from '@/shared/messages/send';
import { MAIN } from '@/shared/languages/languages';
import { SOON_DAYS } from './due';
import { money } from './money';
import { payLink } from './pay-link';
import { toPay } from './to-pay';

const DAY = 86_400_000;

export type ReminderRules = { firstDays: number; secondDays: number };

/** Which reminder is due on this day. Who comes in late, or was missed by an hourly round, gets only the one that fits now. */
export function reminderFor(member: Pick<Member, 'validUntil' | 'deactivatedOn' | 'feeType'>, { firstDays, secondDays }: ReminderRules, now: Date): 'first' | 'second' | null {
  if (member.feeType === 'child' || !member.validUntil || memberStatus(member, now) !== 'active') return null;
  const left = (Date.parse(dayInBelgium(member.validUntil)) - Date.parse(dayInBelgium(now))) / DAY;
  return left <= secondDays ? 'second' : left <= firstDays ? 'first' : null;
}

/** Every hour. The cause holds the last day, so each reminder is made once per period, and a renewal stops the rest. */
export async function remind(payload: Payload, now = new Date()) {
  const rules = await payload.findGlobal({ slug: 'renewal-rules', depth: 0 });
  const { docs: members } = await payload.find({
    collection: 'members', pagination: false, depth: 0,
    where: { and: [{ validUntil: { greater_than: new Date(now.getTime() - 2 * DAY).toISOString() } }, { validUntil: { less_than: new Date(now.getTime() + (SOON_DAYS + 2) * DAY).toISOString() } }] },
    select: { firstName: true, lastName: true, email: true, phone: true, language: true, validUntil: true, deactivatedOn: true, feeType: true },
  });
  const due = members.flatMap((member) => {
    const step = reminderFor(member, rules, now);
    return step ? [{ member, cause: `${member.id}:${dayInBelgium(member.validUntil!)}:${step}` }] : [];
  });
  const current = JSON.stringify(due.map(({ cause }) => `reminder:${cause}`));
  const db = payload.db.drizzle;
  // Nobody should send the first one by hand when the second is there, or either one after the last day.
  await db.execute(sql`
    DELETE FROM sent_messages WHERE message = 'reminder' AND member_id IS NOT NULL AND status IN ('waiting', 'by-hand')
      AND cause NOT IN (SELECT jsonb_array_elements_text(${current}::jsonb))`);
  const { rows } = await db.execute(sql`SELECT cause FROM sent_messages WHERE cause IN (SELECT jsonb_array_elements_text(${current}::jsonb))`);
  const made = new Set(rows.map(({ cause }) => cause));

  for (const { member, cause } of due) {
    if (made.has(`reminder:${cause}`) || (member.email && !(await mayReceive(payload, member.email)))) continue;
    const pay = await toPay(payload, member.id);
    if (pay?.state !== 'pay') continue; // without an account or amount there is nothing to pay with yet: tried again next hour
    await queueMessage(payload, {
      message: 'reminder', cause, soon: false,
      to: { name: `${member.firstName} ${member.lastName}`, email: member.email, phone: member.phone, language: member.language, member: member.id },
      values: { ad: member.firstName, tarih: dateText(member.validUntil!), tutar: money(pay.transfer.amount, member.language ?? MAIN), baglanti: payLink(member.id, member.language) },
    });
  }
}

/** After a payment, or when someone leaves. What is still due comes back within the hour, with the amount that is left. */
export const dropReminders = (payload: Payload, memberId: number, req: PayloadRequest) =>
  payload.delete({ collection: 'sent-messages', where: { and: [{ member: { equals: memberId } }, { message: { equals: 'reminder' } }, { status: { in: ['waiting', 'by-hand'] } }] }, req });
