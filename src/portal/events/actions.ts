'use server';

import { refresh } from 'next/cache';
import { portalOnly } from '@/portal/portal-only';
import { payloadClient, requireLevel } from '@/portal/session';
import type { FormState } from '@/portal/sign-in/actions';
import { cancel, givePlace, markPaid, tellNewTime } from '@/shared/events/registrations';
import { text } from '@/shared/form-data';

// Every function here can be called by anyone who knows its address, so each one checks for itself.

const PROBLEMS: Record<string, string> = { gone: 'Bu kayıt değişmiş. Sayfayı yenile.', full: 'Yeterli boş yer yok. Önce kontenjanı artır veya başka bir kaydı iptal et.' };

async function begin(form: FormData) {
  await portalOnly();
  const user = await requireLevel('door', 'edit');
  const id = text(form, 'id');
  return { user, payload: await payloadClient(), id: /^[1-9]\d{0,8}$/.test(id) ? Number(id) : 0 };
}
function answer(problem: string | void): FormState {
  refresh();
  return problem ? { error: PROBLEMS[problem] } : {};
}

export async function givePlaceStep(_: FormState, form: FormData): Promise<FormState> {
  const { user, payload, id } = await begin(form);
  return answer(await givePlace(payload, id, user));
}

export async function cancelStep(_: FormState, form: FormData): Promise<FormState> {
  const { user, payload, id } = await begin(form);
  return answer(await cancel(payload, id, user));
}

export async function paidStep(_: FormState, form: FormData): Promise<FormState> {
  const { user, payload, id } = await begin(form);
  return answer(await markPaid(payload, id, text(form, 'paid') === 'yes', user));
}

/** From the page of a match, when its time changed. */
export async function tellNewTimeStep(_: FormState, form: FormData): Promise<FormState> {
  const { payload, id } = await begin(form);
  await requireLevel('tickets', 'edit');
  const told = id ? await tellNewTime(payload, id) : 0;
  return { done: told ? `${told} kayıt için mesaj hazırlandı. E-postası olanlara hemen gider.` : 'Herkes bu saati zaten biliyor.' };
}
