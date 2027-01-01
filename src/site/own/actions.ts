'use server';

import type { Problems } from '@/shared/applications/read';
import { text } from '@/shared/form-data';
import { saveOwnData } from '@/shared/members/own-data';
import { currentMember, payloadClient, siteOnly } from '@/site/member/session';

/** Can be called by anyone who knows its address. Changes only the data of whoever is signed in. */
export async function saveOwn(form: FormData): Promise<{ done: true } | { problems: Problems } | { signedOut: true }> {
  await siteOnly();
  const me = await currentMember();
  if (!me) return { signedOut: true };
  const problems = await saveOwnData(await payloadClient(), me.member, (name) => text(form, name));
  return problems ? { problems } : { done: true };
}
