'use server';

import { refresh } from 'next/cache';
import { text } from '@/shared/form-data';
import { portalOnly } from '@/portal/portal-only';
import { payloadClient, requireLevel } from '@/portal/session';
import type { FormState } from '@/portal/sign-in/actions';
import { dateText, memberNumberText } from '@/shared/members/labels';
import { euro, type Method, METHODS } from '@/shared/payments/labels';
import { PaymentRefused, recordPayment, REFUSALS, reversePayment } from '@/shared/payments/payments';
import { readAmount } from '@/shared/payments/rules';

// Every function here can be called by anyone who knows its address, so each one checks for itself.

async function start(form: FormData) {
  await portalOnly();
  const me = await requireLevel('payments', 'edit');
  const id = Number(text(form, 'id'));
  return { me, payload: await payloadClient(), id: Number.isSafeInteger(id) && id > 0 && id < 2 ** 31 ? id : 0 };
}

/** What the rules refuse is an answer, not a crash. */
async function answer(work: () => Promise<string>): Promise<FormState> {
  try {
    return { done: await work() };
  } catch (error) {
    if (error instanceof PaymentRefused) return { error: REFUSALS[error.reason] };
    throw error;
  } finally {
    refresh();
  }
}

const isDay = (day: string) => /^20\d\d-\d\d-\d\d$/.test(day) && !Number.isNaN(Date.parse(day)) && new Date(day).toISOString().startsWith(day);

export async function payStep(_: FormState, form: FormData): Promise<FormState> {
  const { me, payload, id } = await start(form);
  const [amount, paidOn, method] = [readAmount(text(form, 'amount')), text(form, 'paidOn'), text(form, 'method')];
  if (!amount) return { error: 'Tutarı 80 veya 80,50 gibi yaz.' };
  if (!isDay(paidOn)) return { error: 'Geçerli bir ödeme tarihi seç.' };
  if (!Object.hasOwn(METHODS, method)) return { error: 'Banka veya nakit seç.' };
  return answer(async () => {
    const { period, missing } = await recordPayment(payload, { memberId: id, amount, paidOn, method: method as Method, second: text(form, 'second') === 'yes' }, me);
    if (!period) return `Ödeme kaydedildi. ${euro(missing)} daha eksik, bu yüzden üyelik dönemi başlamadı.`;
    return `Ödeme onaylandı. ${memberNumberText(period.memberNumber)}, üyelik dönemi ${dateText(period.startsOn)} – ${dateText(period.endsOn)}.`;
  });
}

export async function reverseStep(_: FormState, form: FormData): Promise<FormState> {
  const { me, payload, id } = await start(form);
  const reason = text(form, 'reason');
  if (reason.length < 3 || reason.length > 1000) return { error: 'Kısa bir neden yaz.' };
  return answer(async () => {
    await reversePayment(payload, id, reason, me);
    return 'Ödeme geri alındı.';
  });
}
