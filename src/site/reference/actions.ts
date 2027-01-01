'use server';

import { text } from '@/shared/form-data';
import type { Problem } from '@/shared/applications/read';
import { answer, nameOther } from '@/shared/references/references';
import { payloadClient, siteOnly } from '@/site/member/session';

// Every function here can be called by anyone who knows its address. The link is what gives access.

export type Given = { done?: boolean; expired?: boolean; problems?: { name?: Problem; contact?: Problem }; typed?: { name: string; contact: string } };

const linkOf = (form: FormData) => text(form, 'link').slice(0, 100);

export async function answerStep(_: Given, form: FormData): Promise<Given> {
  await siteOnly();
  const knows = text(form, 'answer');
  if (knows !== 'yes' && knows !== 'no') return {};
  return (await answer(await payloadClient(), linkOf(form), knows === 'yes')) ? { done: true } : { expired: true };
}

export async function otherStep(_: Given, form: FormData): Promise<Given> {
  await siteOnly();
  const typed = { name: text(form, 'name').slice(0, 160), contact: text(form, 'contact').slice(0, 255) };
  const result = await nameOther(await payloadClient(), linkOf(form), typed);
  return !result ? { expired: true } : 'problems' in result ? { problems: result.problems, typed } : { done: true };
}
