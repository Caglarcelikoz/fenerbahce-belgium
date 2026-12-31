import type { Payload, PayloadRequest, Where } from 'payload';
import { log } from '@/shared/collections/log-entries';
import { together } from '@/shared/members/register';
import type { NumberKind } from './numbers';
import { seal, unseal } from './seal';

const ownerOf = (member: number, kind: NumberKind) => `${member}:${kind}`;
const where = (member: number, kind: NumberKind): Where => ({ and: [{ member: { equals: member } }, { kind: { equals: kind } }] });
const about = (member: number, kind: NumberKind) => ({ collection: 'members', record: String(member), details: kind });

/** `number` comes from `readNumber`. Replaces an earlier one. */
export async function saveNumber(payload: Payload, req: PayloadRequest, member: number, kind: NumberKind, number: string) {
  req.context.logAs = false;
  const sealed = seal(number, ownerOf(member, kind));
  await together(req, async () => {
    const { docs } = await payload.update({ collection: 'identity-records', where: where(member, kind), data: { sealed }, req });
    if (!docs.length) await payload.create({ collection: 'identity-records', data: { member, kind, sealed }, req });
    await log(req, { action: 'identity-saved', ...about(member, kind) });
  });
}

/** Check first who asks. It is in the log before anyone sees it. */
export async function openNumber(payload: Payload, req: PayloadRequest, member: number, kind: NumberKind) {
  const { docs: [record] } = await payload.find({ collection: 'identity-records', where: where(member, kind), limit: 1, depth: 0, req });
  if (!record) return null;
  const number = unseal(record.sealed, ownerOf(member, kind));
  await log(req, { action: 'identity-opened', ...about(member, kind) });
  return number;
}
