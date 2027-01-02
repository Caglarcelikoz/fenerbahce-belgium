import type { TypedUser } from 'payload';
import { payloadClient } from '@/portal/session';
import { withFamily } from '@/shared/family/family';
import { inOrder, LIST_FIELDS, withState } from './list';

/** Everyone in the register, as far as this person may see. */
export async function allRows(user: TypedUser) {
  const payload = await payloadClient();
  const [{ docs }, family] = await Promise.all([payload.find({ collection: 'members', pagination: false, depth: 0, select: LIST_FIELDS, user, overrideAccess: false }), withFamily(payload)]);
  return inOrder(docs.map((member) => ({ ...withState(member), family: family.has(member.id) })));
}
