import type { TypedUser } from 'payload';
import { allRows } from '@/portal/members/rows';
import { mayI, payloadClient } from '@/portal/session';
import { asRow, PAYMENT_FIELDS } from './list';

/** Every payment, the newest first, as far as this person may see. */
export async function allPayments(user: TypedUser) {
  const { docs } = await (await payloadClient()).find({ collection: 'payments', sort: ['-paidOn', '-id'], pagination: false, depth: 0, select: PAYMENT_FIELDS, user, overrideAccess: false });
  return docs.map(asRow);
}

/** Who sees payments but no members gets no names. */
export const membersIfAllowed = async (user: TypedUser) => ((await mayI('members', 'view')) ? allRows(user) : []);

/** Whoever sees payments may know the amounts, also without access to the rules. */
export const feeYears = async () => (await (await payloadClient()).find({ collection: 'fees', pagination: false, depth: 0 })).docs;

/** Whether members can see where to pay. */
export const accountKnown = async () => !!(await (await payloadClient()).findGlobal({ slug: 'payment-details', depth: 0 })).iban;
