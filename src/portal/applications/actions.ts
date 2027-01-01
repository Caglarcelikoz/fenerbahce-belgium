'use server';

import { refresh } from 'next/cache';
import type { Payload, TypedUser } from 'payload';
import { portalOnly } from '@/portal/portal-only';
import { payloadClient, requireLevel } from '@/portal/session';
import type { FormState } from '@/portal/sign-in/actions';
import { text } from '@/shared/form-data';
import { askAgain, askForOther, choose, confirmByHand, giveBack, takeOver } from '@/shared/references/references';

// Every function here can be called by anyone who knows its address, so each one checks for itself.

async function step(form: FormData, done: string, work: (payload: Payload, id: number, me: TypedUser) => Promise<string | undefined>): Promise<FormState> {
  await portalOnly();
  const me = await requireLevel('members', 'edit');
  const id = Number(text(form, 'id'));
  if (!Number.isSafeInteger(id) || id < 1) return { error: 'Referans bulunamadı.' };
  const error = await work(await payloadClient(), id, me);
  refresh();
  return error ? { error } : { done };
}

export const chooseStep = async (_: FormState, form: FormData) => step(form, 'Üyeye soruldu.', (payload, id, me) => choose(payload, id, Number(text(form, 'member')), me));
export const askAgainStep = async (_: FormState, form: FormData) => step(form, 'Yeniden soruldu.', askAgain);
export const confirmStep = async (_: FormState, form: FormData) => step(form, 'Doğrulandı.', confirmByHand);
export const askOtherStep = async (_: FormState, form: FormData) => step(form, 'Adaya yazıldı.', askForOther);
export const takeOverStep = async (_: FormState, form: FormData) => step(form, 'Referans oldun.', takeOver);
export const giveBackStep = async (_: FormState, form: FormData) => step(form, 'Geri alındı.', giveBack);
