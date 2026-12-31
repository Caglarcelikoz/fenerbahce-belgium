import type { Payload } from 'payload';
import { today } from '@/shared/members/periods';

/** Examples, until the treasurer confirms the real amounts. The board changes them in the CMS. */
export const exampleFees = { standard: 80, women: 50, youth: 50, board: 100, business: 100 };

/** The first amounts, so a payment can be entered. Returns false when there already are some. */
export async function fillFees(payload: Payload, years = [Number(today().slice(0, 4))]) {
  if ((await payload.count({ collection: 'fees' })).totalDocs) return false;
  for (const year of years) await payload.create({ collection: 'fees', data: { year, ...exampleFees } });
  return true;
}
