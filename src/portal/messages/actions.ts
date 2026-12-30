'use server';

import { randomUUID } from 'node:crypto';
import { refresh } from 'next/cache';
import { text } from '@/portal/form-data';
import { portalOnly } from '@/portal/portal-only';
import { payloadClient, requireLevel } from '@/portal/session';
import type { FormState } from '@/portal/sign-in/actions';
import { isLanguage } from '@/shared/languages/languages';
import { examples, MEMBER_MESSAGES, type Values } from '@/shared/messages/messages';
import { queueMessage, sendSoon } from '@/shared/messages/send';

// Every function here can be called by anyone who knows its address, so each one checks for itself.

/** With example values, to the person who asks. */
export async function trySendStep(_: FormState, form: FormData): Promise<FormState> {
  await portalOnly();
  const me = await requireLevel('rules', 'edit');
  const [message, language] = [MEMBER_MESSAGES.find((key) => key === text(form, 'message')), text(form, 'language')];
  if (!message || !isLanguage(language)) return { error: 'Bir mesaj ve bir dil seç.' };
  await queueMessage(await payloadClient(), { message, cause: `try:${randomUUID()}`, to: { name: me.name, email: me.email, language }, values: examples(message) as Values<typeof message> });
  refresh();
  return { done: `Deneme ${me.email} adresine gönderiliyor.` };
}

async function change(form: FormData, from: 'by-hand' | 'failed', data: object) {
  await portalOnly();
  const me = await requireLevel('members', 'edit');
  const id = Number(text(form, 'id'));
  if (!Number.isInteger(id) || id < 1) return false;
  const payload = await payloadClient();
  const { docs } = await payload.update({ collection: 'sent-messages', where: { and: [{ id: { equals: id } }, { status: { equals: from } }] }, data, user: me });
  refresh();
  return docs.length === 1 && payload;
}

const GONE = 'Bu mesajın durumu bu arada değişti.';

export async function sentByHandStep(_: FormState, form: FormData): Promise<FormState> {
  return (await change(form, 'by-hand', { status: 'sent', sentAt: new Date().toISOString(), text: '' })) ? { done: 'Kaydedildi.' } : { error: GONE };
}

export async function tryAgainStep(_: FormState, form: FormData): Promise<FormState> {
  const payload = await change(form, 'failed', { status: 'waiting', attempts: 0, nextAttemptAt: new Date().toISOString() });
  if (!payload) return { error: GONE };
  sendSoon(payload);
  return { done: 'Yeniden gönderiliyor.' };
}
