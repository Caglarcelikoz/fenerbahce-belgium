'use server';

import { refresh } from 'next/cache';
import { createLocalReq } from 'payload';
import { portalOnly } from '@/portal/portal-only';
import { payloadClient, requireLevel } from '@/portal/session';
import type { FormState } from '@/portal/sign-in/actions';
import { log } from '@/shared/collections/log-entries';
import { fileOf, removeFiles, saveFile } from '@/shared/files/private-files';
import type { FileKind } from '@/shared/files/uploads';
import { text } from '@/shared/form-data';
import { isNumberKind, NUMBER_KINDS, readNumber, showNumber } from '@/shared/identity/numbers';
import { openNumber, saveNumber } from '@/shared/identity/records';
import { identityIsOpen } from '@/shared/identity/seal';

// Every function here can be called by anyone who knows its address, so each one checks for itself.

const CLOSED = 'Kimlik bilgileri henüz açık değil.';

async function start(form: FormData, area: 'members' | 'identity') {
  await portalOnly();
  const me = await requireLevel(area, 'edit');
  const payload = await payloadClient();
  const id = Number(text(form, 'id'));
  const member = Number.isSafeInteger(id) && id > 0 ? await payload.findByID({ collection: 'members', id, depth: 0, disableErrors: true }) : null;
  return { payload, member, req: await createLocalReq({ user: me }, payload) };
}

async function save(form: FormData, kind: FileKind): Promise<FormState> {
  const { payload, member, req } = await start(form, kind === 'portrait' ? 'members' : 'identity');
  if (!member) return { error: 'Üye bulunamadı.' };
  if (kind === 'identity' && !identityIsOpen()) return { error: CLOSED };
  const file = form.get('file');
  if (!(file instanceof File) || !file.size) return { error: 'Bir dosya seç.' };
  const saved = await saveFile(payload, member.id, kind, Buffer.from(await file.arrayBuffer()));
  if (!saved) return { error: kind === 'portrait' ? 'Bu dosya bir fotoğraf değil. JPG veya PNG seç.' : 'Bu dosya açılamadı. Fotoğraf veya PDF seç, en çok 4 MB.' };
  await log(req, { action: kind === 'portrait' ? 'photo-saved' : 'identity-saved', collection: 'members', record: String(member.id), details: kind === 'identity' ? 'identity-copy' : undefined });
  refresh();
  return { done: 'Kaydedildi.' };
}

export const savePhotoStep = async (_: FormState, form: FormData) => save(form, 'portrait');
export const saveCopyStep = async (_: FormState, form: FormData) => save(form, 'identity');

export async function removePhotoStep(_: FormState, form: FormData): Promise<FormState> {
  const { payload, member, req } = await start(form, 'members');
  if (!member) return { error: 'Üye bulunamadı.' };
  if ((await removeFiles(payload, member.id, 'portrait')).length) await log(req, { action: 'photo-deleted', collection: 'members', record: String(member.id) });
  refresh();
  return { done: 'Fotoğraf silindi.' };
}

/** The document was only there for this check (M5). */
export async function checkedStep(_: FormState, form: FormData): Promise<FormState> {
  const { payload, member, req } = await start(form, 'identity');
  if (!member) return { error: 'Üye bulunamadı.' };
  if (await fileOf(payload, member.id, 'identity')) {
    await removeFiles(payload, member.id, 'identity');
    await log(req, { action: 'identity-checked', collection: 'members', record: String(member.id) });
  }
  refresh();
  return { done: 'Kontrol kaydedildi, fotokopi silindi.' };
}

export async function saveNumberStep(_: FormState, form: FormData): Promise<FormState> {
  const { payload, member, req } = await start(form, 'identity');
  if (!member) return { error: 'Üye bulunamadı.' };
  if (!identityIsOpen()) return { error: CLOSED };
  const kind = text(form, 'kind');
  const number = isNumberKind(kind) && readNumber(kind, text(form, 'number'));
  if (!number || !isNumberKind(kind)) return { error: 'Bu numara doğru değil. 11 haneyi kontrol et.' };
  await saveNumber(payload, req, member.id, kind, number);
  refresh();
  return { done: `${NUMBER_KINDS[kind]} kaydedildi.` };
}

export async function showNumberStep(_: FormState, form: FormData): Promise<FormState> {
  const { payload, member, req } = await start(form, 'identity');
  const kind = text(form, 'kind');
  if (!member || !isNumberKind(kind)) return { error: 'Üye bulunamadı.' };
  const number = await openNumber(payload, req, member.id, kind);
  return number ? { done: showNumber(kind, number) } : { error: 'Kayıtlı numara yok.' };
}
