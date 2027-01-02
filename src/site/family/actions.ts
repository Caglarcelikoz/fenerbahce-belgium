'use server';

import { refresh } from 'next/cache';
import { answer, ask, leave } from '@/shared/family/family';
import { numberIn } from '@/shared/family/rules';
import { text } from '@/shared/form-data';
import { currentMember, payloadClient, siteOnly } from '@/site/member/session';

// Every function here can be called by anyone who knows its address, so each one checks for itself.

/** The answer never says whether that member exists. */
export async function askFamily(form: FormData): Promise<'sent' | 'too-many' | 'signed-out'> {
  await siteOnly();
  const me = await currentMember();
  return me ? ask(await payloadClient(), me.member, numberIn(text(form, 'number').slice(0, 30)), text(form, 'surname').slice(0, 100)) : 'signed-out';
}

const link = (form: FormData) => {
  const id = Number(text(form, 'link'));
  return Number.isSafeInteger(id) && id > 0 && id < 1e9 ? id : 0;
};

export async function answerFamily(form: FormData) {
  await siteOnly();
  const me = await currentMember();
  if (me && link(form)) await answer(await payloadClient(), me.member, link(form), text(form, 'answer') === 'yes');
  refresh();
}

export async function leaveFamily(form: FormData) {
  await siteOnly();
  const me = await currentMember();
  if (me && link(form)) await leave(await payloadClient(), me.member, link(form));
  refresh();
}
