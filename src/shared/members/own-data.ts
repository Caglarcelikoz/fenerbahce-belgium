import { createLocalReq, type Payload } from 'payload';
import type { Member } from '@/payload-types';
import { type Missing, readMissing } from '@/shared/applications/missing';
import type { Problems } from '@/shared/applications/read';
import { log } from '@/shared/collections/log-entries';
import { isLanguage } from '@/shared/languages/languages';
import { today } from './periods';
import { together } from './register';

// What a member may change without the board. Name, birth date and fee type are not here on purpose, and an email address has to be confirmed first.

const ASKED: Missing[] = ['phone', 'address'];
export const OWN_FIELDS = { phone: true, country: true, address: true, postalCode: true, city: true, province: true, language: true } as const;

/** The rules of the application form. A country the board chose may stay, also when the form does not offer it. */
export function readOwnData(typed: (name: string) => string, present: string | null | undefined, day: string) {
  const { problems, data } = readMissing(typed, ASKED, { country: typed('country') }, day);
  if (present && typed('country') === present) delete problems.country;
  const language = typed('language');
  return { problems, data: { ...data, ...(isLanguage(language) && { language }) } as Pick<Member, keyof typeof OWN_FIELDS> };
}

/** Gives the mistakes, or nothing when it was saved. The log says which fields changed, never what was in them. */
export async function saveOwnData(payload: Payload, id: number, typed: (name: string) => string, action: 'changed-own' | 'changed-by-parent' = 'changed-own'): Promise<Problems | null> {
  const req = await createLocalReq({}, payload);
  const before = await payload.findByID({ collection: 'members', id, depth: 0, req });
  const { problems, data } = readOwnData(typed, before.country, today());
  if (Object.keys(problems).length) return problems;
  await together(req, async () => {
    const after = await payload.update({ collection: 'members', id, data, depth: 0, req });
    const changed = (Object.keys(data) as (keyof typeof data)[]).filter((name) => (before[name] ?? null) !== (after[name] ?? null));
    if (changed.length) await log(req, { action, collection: 'members', record: String(id), details: changed.join(',') });
  });
  return null;
}
