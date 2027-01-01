'use server';

import { refresh } from 'next/cache';
import { text } from '@/shared/form-data';
import { portalOnly } from '@/portal/portal-only';
import { payloadClient, requireLevel } from '@/portal/session';
import type { FormState } from '@/portal/sign-in/actions';
import { renewCard } from '@/shared/card/code';
import { deactivate, reactivate } from '@/shared/members/register';

// Every function here can be called by anyone who knows its address, so each one checks for itself.

async function find(form: FormData) {
  await portalOnly();
  const me = await requireLevel('members', 'edit');
  const payload = await payloadClient();
  const id = Number(text(form, 'id'));
  const member = Number.isSafeInteger(id) && id > 0 ? await payload.findByID({ collection: 'members', id, depth: 0, disableErrors: true }) : null;
  return { me, payload, member };
}

export async function deactivateStep(_: FormState, form: FormData): Promise<FormState> {
  const { me, payload, member } = await find(form);
  if (!member) return { error: 'Üye bulunamadı.' };
  const reason = text(form, 'reason');
  if (reason.length < 3 || reason.length > 1000) return { error: 'Kısa bir neden yaz.' };
  if (!member.deactivatedOn) await deactivate(payload, member.id, reason, me);
  refresh();
  return { done: 'Üyelikten çıkarıldı.' };
}

export async function renewCardStep(_: FormState, form: FormData): Promise<FormState> {
  const { me, payload, member } = await find(form);
  if (!member) return { error: 'Üye bulunamadı.' };
  await renewCard(payload, member.id, me);
  return { done: 'Yeni QR kodu hazır. Üye, sayfasını açınca yeni kodu görür.' };
}

export async function reactivateStep(_: FormState, form: FormData): Promise<FormState> {
  const { me, payload, member } = await find(form);
  if (!member) return { error: 'Üye bulunamadı.' };
  if (member.deactivatedOn) await reactivate(payload, member.id, me);
  refresh();
  return { done: 'Üyeliğe geri alındı.' };
}
