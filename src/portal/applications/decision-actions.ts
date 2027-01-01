'use server';

import { refresh } from 'next/cache';
import type { Payload, TypedUser } from 'payload';
import { portalOnly } from '@/portal/portal-only';
import { payloadClient, requireLevel } from '@/portal/session';
import type { FormState } from '@/portal/sign-in/actions';
import { isMissing } from '@/shared/applications/missing';
import { approve, askFor, isCheck, Refused, reject, sayWho, tick } from '@/shared/applications/review';
import { text } from '@/shared/form-data';
import { FEE_TYPES } from '@/shared/members/labels';
import type { PaidFeeType } from '@/shared/payments/rules';

// Every function here can be called by anyone who knows its address, so each one checks for itself.

type Me = TypedUser & { role?: string | null };

async function step(form: FormData, work: (payload: Payload, id: number, me: Me) => Promise<string>, needs: 'members' | 'identity' = 'members'): Promise<FormState> {
  await portalOnly();
  await requireLevel('members', 'edit');
  const me = await requireLevel(needs, 'edit');
  const id = Number(text(form, 'id'));
  const payload = await payloadClient();
  if (!Number.isSafeInteger(id) || id < 1 || !(await payload.count({ collection: 'applications', where: { id: { equals: id } } })).totalDocs) return { error: 'Başvuru bulunamadı.' };
  try {
    return { done: await work(payload, id, me) };
  } catch (error) {
    if (error instanceof Refused) return { error: error.message };
    throw error;
  } finally {
    refresh();
  }
}

/** The page shows the change itself, so nothing else has to be said. */
const SHOWN = '';

export async function tickStep(_: FormState, form: FormData): Promise<FormState> {
  const check = text(form, 'check');
  if (!isCheck(check)) return { error: 'Kontrol bulunamadı.' };
  return step(form, async (payload, id, me) => {
    await tick(payload, id, check, text(form, 'on') === 'yes', me);
    return SHOWN;
  }, check === 'identity' ? 'identity' : 'members');
}

export async function whoStep(_: FormState, form: FormData): Promise<FormState> {
  const who = text(form, 'who');
  return step(form, async (payload, id, me) => {
    await sayWho(payload, id, who === 'new' ? 'new' : Number(who) || null, me);
    return SHOWN;
  });
}

export async function askStep(_: FormState, form: FormData): Promise<FormState> {
  const missing = form.getAll('missing').filter((name): name is string => typeof name === 'string').filter(isMissing);
  if (!missing.length) return { error: 'En az bir bilgi seç.' };
  return step(form, async (payload, id, me) => {
    await askFor(payload, id, missing, me);
    return 'Adaya yazıldı.';
  });
}

/** Only administrators decide (M6). */
const decide = (form: FormData, work: (payload: Payload, id: number, me: Me) => Promise<string>) =>
  step(form, async (payload, id, me) => {
    if (me.role !== 'administrator') throw new Refused('Yalnızca yöneticiler karar verebilir.');
    return work(payload, id, me);
  });

export async function approveStep(_: FormState, form: FormData): Promise<FormState> {
  const feeType = text(form, 'feeType');
  if (!Object.hasOwn(FEE_TYPES, feeType) || feeType === 'child') return { error: 'Aidat türünü seç.' };
  return decide(form, async (payload, id, me) => {
    const { left } = await approve(payload, id, feeType as PaidFeeType, me);
    return left ? `Onayın kaydedildi. ${left} onay daha gerekiyor.` : 'Onaylandı.';
  });
}

export async function rejectStep(_: FormState, form: FormData): Promise<FormState> {
  const reason = text(form, 'reason');
  if (reason.length < 3 || reason.length > 1000) return { error: 'Kısa bir neden yaz.' };
  return decide(form, async (payload, id, me) => {
    await reject(payload, id, reason, me);
    return 'Reddedildi.';
  });
}
