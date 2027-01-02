'use server';

import type { Problems } from '@/shared/applications/read';
import { text } from '@/shared/form-data';
import { isParentOf } from '@/shared/family/family';
import { saveOwnData } from '@/shared/members/own-data';
import { currentMember, payloadClient, siteOnly } from '@/site/member/session';

/** Can be called by anyone who knows its address. Changes only the data of whoever is signed in, or of their own child. */
export async function saveOwn(form: FormData): Promise<{ done: true } | { problems: Problems } | { signedOut: true }> {
  await siteOnly();
  const me = await currentMember();
  if (!me) return { signedOut: true };
  const [payload, child] = [await payloadClient(), Number(text(form, 'child'))];
  if (child && !(Number.isSafeInteger(child) && (await isParentOf(payload, me.member, child)))) return { signedOut: true };
  const problems = await saveOwnData(payload, child || me.member, (name) => text(form, name), child ? 'changed-by-parent' : 'changed-own');
  return problems ? { problems } : { done: true };
}
