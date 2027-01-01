'use server';

import { refresh } from 'next/cache';
import { createLocalReq } from 'payload';
import { portalOnly } from '@/portal/portal-only';
import { payloadClient, requireLevel } from '@/portal/session';
import type { FormState } from '@/portal/sign-in/actions';
import { tick } from '@/shared/applications/review';
import { log } from '@/shared/collections/log-entries';
import { fileOf, removeFiles, saveFile } from '@/shared/files/private-files';
import type { FileKind } from '@/shared/files/uploads';
import { text } from '@/shared/form-data';
import { isNumberKind, NUMBER_KINDS, readNumber, showNumber } from '@/shared/identity/numbers';
import { openNumber, saveNumber } from '@/shared/identity/records';
import { identityIsOpen } from '@/shared/identity/seal';
import { type Owner, recordOf } from '@/shared/owner';

// Every function here can be called by anyone who knows its address, so each one checks for itself.

const CLOSED = 'Kimlik bilgileri henüz açık değil.';

/** After the decision an application can only be looked at. */
async function start(form: FormData, area: 'members' | 'identity', looking = false) {
  await portalOnly();
  const me = await requireLevel(area, 'edit');
  const payload = await payloadClient();
  const id = Number(text(form, 'id'));
  const owner: Owner = text(form, 'about') === 'applications' ? { application: id } : { member: id };
  const { collection } = recordOf(owner);
  const found = Number.isSafeInteger(id) && id > 0 && (await payload.count({ collection, where: { and: [{ id: { equals: id } }, ...(collection === 'applications' && !looking ? [{ state: { equals: 'open' } }] : [])] } })).totalDocs > 0;
  return { me, payload, owner: found ? owner : null, req: await createLocalReq({ user: me }, payload) };
}

async function save(form: FormData, kind: FileKind): Promise<FormState> {
  const { payload, owner, req } = await start(form, kind === 'portrait' ? 'members' : 'identity');
  if (!owner) return { error: 'Kayıt bulunamadı.' };
  if (kind === 'identity' && !identityIsOpen()) return { error: CLOSED };
  const file = form.get('file');
  if (!(file instanceof File) || !file.size) return { error: 'Bir dosya seç.' };
  const saved = await saveFile(payload, owner, kind, Buffer.from(await file.arrayBuffer()));
  if (!saved) return { error: kind === 'portrait' ? 'Bu dosya bir fotoğraf değil. JPG veya PNG seç.' : 'Bu dosya açılamadı. Fotoğraf veya PDF seç, en çok 4 MB.' };
  await log(req, { action: kind === 'portrait' ? 'photo-saved' : 'identity-saved', ...recordOf(owner), details: kind === 'identity' ? 'identity-copy' : undefined });
  refresh();
  return { done: 'Kaydedildi.' };
}

export const savePhotoStep = async (_: FormState, form: FormData) => save(form, 'portrait');
export const saveCopyStep = async (_: FormState, form: FormData) => save(form, 'identity');

export async function removePhotoStep(_: FormState, form: FormData): Promise<FormState> {
  const { payload, owner, req } = await start(form, 'members');
  if (!owner) return { error: 'Kayıt bulunamadı.' };
  if ((await removeFiles(payload, owner, 'portrait')).length) await log(req, { action: 'photo-deleted', ...recordOf(owner) });
  refresh();
  return { done: 'Fotoğraf silindi.' };
}

/** The document was only there for this check (M5). */
export async function checkedStep(_: FormState, form: FormData): Promise<FormState> {
  const { payload, owner, req, me } = await start(form, 'identity');
  if (!owner) return { error: 'Kayıt bulunamadı.' };
  if (await fileOf(payload, owner, 'identity')) {
    await removeFiles(payload, owner, 'identity');
    await log(req, { action: 'identity-checked', ...recordOf(owner) });
    if ('application' in owner) await tick(payload, owner.application, 'identity', true, me);
  }
  refresh();
  return { done: 'Kontrol kaydedildi, fotokopi silindi.' };
}

export async function saveNumberStep(_: FormState, form: FormData): Promise<FormState> {
  const { payload, owner, req } = await start(form, 'identity');
  if (!owner) return { error: 'Kayıt bulunamadı.' };
  if (!identityIsOpen()) return { error: CLOSED };
  const kind = text(form, 'kind');
  const number = isNumberKind(kind) && readNumber(kind, text(form, 'number'));
  if (!number || !isNumberKind(kind)) return { error: 'Bu numara doğru değil. Kimlik numaraları 11 hanedir, pasaport ve Passolig numarasında harf de olabilir.' };
  await saveNumber(payload, req, owner, kind, number);
  refresh();
  return { done: `${NUMBER_KINDS[kind]} kaydedildi.` };
}

export async function showNumberStep(_: FormState, form: FormData): Promise<FormState> {
  const { payload, owner, req } = await start(form, 'identity', true);
  const kind = text(form, 'kind');
  if (!owner || !isNumberKind(kind)) return { error: 'Kayıt bulunamadı.' };
  const number = await openNumber(payload, req, owner, kind);
  return number ? { done: showNumber(kind, number) } : { error: 'Kayıtlı numara yok.' };
}
