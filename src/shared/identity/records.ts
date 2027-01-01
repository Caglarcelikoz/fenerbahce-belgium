import type { Payload, PayloadRequest, Where } from 'payload';
import { log } from '@/shared/collections/log-entries';
import { together } from '@/shared/members/register';
import { belongsTo, type Owner, recordOf } from '@/shared/owner';
import type { NumberKind } from './numbers';
import { seal, unseal } from './seal';

const sealedFor = (owner: Owner, kind: NumberKind) => ('member' in owner ? `${owner.member}:${kind}` : `application:${owner.application}:${kind}`);
const where = (owner: Owner, kind: NumberKind): Where => ({ and: [belongsTo(owner), { kind: { equals: kind } }] });
const about = (owner: Owner, kind: NumberKind) => ({ ...recordOf(owner), details: kind });

/** `number` comes from `readNumber`. Replaces an earlier one. */
export async function saveNumber(payload: Payload, req: PayloadRequest, owner: Owner, kind: NumberKind, number: string) {
  req.context.logAs = false;
  const sealed = seal(number, sealedFor(owner, kind));
  await together(req, async () => {
    const { docs } = await payload.update({ collection: 'identity-records', where: where(owner, kind), data: { sealed }, req });
    if (!docs.length) await payload.create({ collection: 'identity-records', data: { ...owner, kind, sealed }, req });
    await log(req, { action: 'identity-saved', ...about(owner, kind) });
  });
}

/** From someone who applied to the member they become. Nobody sees them on the way. */
export async function passNumbers(payload: Payload, req: PayloadRequest, from: Owner, to: Owner) {
  const { docs } = await payload.find({ collection: 'identity-records', where: belongsTo(from), pagination: false, depth: 0, req });
  for (const { id, kind, sealed } of docs) {
    const number = unseal(sealed, sealedFor(from, kind));
    await payload.delete({ collection: 'identity-records', id, req });
    await saveNumber(payload, req, to, kind, number);
  }
}

/** Check first who asks. It is in the log before anyone sees it. */
export async function openNumber(payload: Payload, req: PayloadRequest, owner: Owner, kind: NumberKind) {
  const { docs: [record] } = await payload.find({ collection: 'identity-records', where: where(owner, kind), limit: 1, depth: 0, req });
  if (!record) return null;
  const number = unseal(record.sealed, sealedFor(owner, kind));
  await log(req, { action: 'identity-opened', ...about(owner, kind) });
  return number;
}
