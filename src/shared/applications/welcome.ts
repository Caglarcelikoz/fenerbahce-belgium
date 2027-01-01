import type { Payload, PayloadRequest } from 'payload';
import { env } from '@/shared/env';
import { MAIN } from '@/shared/languages/languages';
import { memberNumberText } from '@/shared/members/labels';
import { queueMessage } from '@/shared/messages/send';

/** With the first fee after an approval. Someone who renews, or whom the board entered itself, gets none. */
export async function welcome(payload: Payload, req: PayloadRequest, memberId: number, memberNumber: number) {
  const { docs: [application] } = await payload.find({ collection: 'applications', where: { and: [{ member: { equals: memberId } }, { state: { equals: 'approved' } }] }, sort: '-decidedAt', limit: 1, depth: 0, req });
  if (!application?.decidedAt) return;
  const { totalDocs: periods } = await payload.count({ collection: 'membership-periods', where: { and: [{ member: { equals: memberId } }, { createdAt: { greater_than: application.decidedAt } }] }, req });
  if (periods !== 1) return;
  const { firstName, lastName, email, phone, language } = await payload.findByID({ collection: 'members', id: memberId, depth: 0, req });
  await queueMessage(payload, {
    message: 'welcome', cause: String(application.id), req, // a payment that is corrected does not welcome anyone twice
    to: { name: `${firstName} ${lastName}`, email, phone, language, member: memberId },
    values: { ad: firstName, no: memberNumberText(memberNumber), baglanti: new URL(`/${language ?? MAIN}/giris`, env.siteUrl).href },
  });
}
