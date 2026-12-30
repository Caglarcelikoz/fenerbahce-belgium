import type { TypedUser } from 'payload';
import { payloadClient } from '@/portal/session';
import { inOrder, LIST_FIELDS, withState } from './list';

/** Everyone in the register, as far as this person may see. */
export async function allRows(user: TypedUser) {
  const { docs } = await (await payloadClient()).find({ collection: 'members', pagination: false, depth: 0, select: LIST_FIELDS, user, overrideAccess: false });
  return inOrder(docs.map((member) => withState(member)));
}
