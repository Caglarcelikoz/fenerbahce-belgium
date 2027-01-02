'use server';

import { refresh } from 'next/cache';
import { redirect } from 'next/navigation';
import { createLocalReq } from 'payload';
import { looksLikeEmail, text } from '@/shared/form-data';
import { portalOnly } from '@/portal/portal-only';
import { payloadClient, requireLevel, savedLevels } from '@/portal/session';
import { changeEmail, invite, logUser, resetPassword } from '@/portal/sign-in/accounts';
import type { FormState } from '@/portal/sign-in/actions';
import { block, endAccess, setRole } from '@/portal/sign-in/store';
import { log } from '@/shared/collections/log-entries';
import { MailError } from '@/shared/mail';
import { isPayloadError } from '@/shared/payload-error';
import { AREA_NAMES, EDITABLE_ROLES, levelsFor, type Role, type RoleLevels, ROLES } from '@/shared/roles/roles';

// Every function here can be called by anyone who knows its address, so each one checks for itself.

const LAST_ADMINISTRATOR = 'En az bir etkin yönetici kalmalı. Önce başka birini yönetici yap.';

async function administrator() {
  await portalOnly();
  return requireLevel('system', 'edit');
}

const readRole = (form: FormData) => (Object.keys(ROLES) as Role[]).find((role) => role === text(form, 'role'));

async function findUser(form: FormData) {
  const id = Number(text(form, 'id'));
  if (!Number.isInteger(id) || id < 1) return null;
  return (await payloadClient()).findByID({ collection: 'board-users', id, depth: 0, disableErrors: true });
}

const taken = (error: unknown, message: string): FormState => {
  if (isPayloadError(error, 'ValidationError')) return { error: message };
  throw error;
};

export async function inviteStep(_: FormState, form: FormData): Promise<FormState> {
  const me = await administrator();
  const [name, email, role] = [text(form, 'name'), text(form, 'email'), readRole(form)];
  if (!name || name.length > 100 || !looksLikeEmail(email) || !role) return { error: 'Ad soyad, geçerli bir e-posta adresi ve bir rol seç.' };
  try {
    await invite(await payloadClient(), { name, email, role }, me);
  } catch (error) {
    if (error instanceof MailError) {
      refresh();
      return { error: `${name} eklendi ama davet gönderilemedi. Aşağıdan yeniden gönder.` };
    }
    return taken(error, 'Bu e-posta adresi geçersiz veya zaten kullanılıyor.');
  }
  refresh();
  return { done: `${name} davet edildi.` };
}

export async function changeUserStep(_: FormState, form: FormData): Promise<FormState> {
  const me = await administrator();
  const user = await findUser(form);
  const [name, role, member] = [text(form, 'name'), readRole(form), Number(text(form, 'member')) || null];
  if (!user || !name || name.length > 100 || !role) return { error: 'Ad soyad yaz ve bir rol seç.' };

  const payload = await payloadClient();
  const changed = [name !== user.name && 'name', member !== (user.member ?? null) && 'member'].filter((field) => typeof field === 'string');
  try {
    if (changed.length) await payload.update({ collection: 'board-users', id: user.id, data: { name, member } });
  } catch (error) {
    return taken(error, 'Bu üye kaydı bulunamadı veya başka bir kullanıcıya bağlı.');
  }
  const roleKept = role === user.role || (await setRole(payload, user.id, role));
  if (roleKept && role !== user.role) changed.push(`role:${user.role}>${role}`);
  if (changed.length) await logUser(payload, 'user-changed', user.id, me, changed.join(','));
  refresh();
  return roleKept ? { done: 'Kaydedildi.' } : { error: LAST_ADMINISTRATOR };
}

export async function blockStep(_: FormState, form: FormData): Promise<FormState> {
  const me = await administrator();
  const user = await findUser(form);
  if (!user) return { error: 'Kullanıcı bulunamadı.' };
  const payload = await payloadClient();

  if (user.blockedAt) {
    await payload.update({ collection: 'board-users', id: user.id, data: { blockedAt: null } });
    await logUser(payload, 'unblocked', user.id, me);
    refresh();
    return { done: 'Engel kaldırıldı.' };
  }
  if (user.id === me.id) return { error: 'Kendini engelleyemezsin.' };
  if (!(await block(payload, user.id))) return { error: LAST_ADMINISTRATOR };
  await endAccess(payload, user.id);
  await logUser(payload, 'blocked', user.id, me);
  refresh();
  return { done: 'Engellendi ve oturumları kapatıldı.' };
}

export async function resetPasswordStep(_: FormState, form: FormData): Promise<FormState> {
  const me = await administrator();
  const user = await findUser(form);
  if (!user) return { error: 'Kullanıcı bulunamadı.' };
  try {
    await resetPassword(await payloadClient(), user.id, me);
  } catch (error) {
    if (error instanceof MailError) return { error: 'Oturumları kapatıldı ama bağlantı gönderilemedi. Tekrar dene.' };
    throw error;
  }
  if (user.id === me.id) redirect('/giris');
  refresh();
  return { done: 'Oturumları kapatıldı ve yeni bir bağlantı gönderildi.' };
}

export async function changeEmailStep(_: FormState, form: FormData): Promise<FormState> {
  const me = await administrator();
  const [user, email] = [await findUser(form), text(form, 'email')];
  if (!user || !looksLikeEmail(email)) return { error: 'Geçerli bir e-posta adresi yaz.' };
  try {
    await changeEmail(await payloadClient(), user.id, email, me);
  } catch (error) {
    return taken(error, 'Bu e-posta adresi geçersiz veya zaten kullanılıyor.');
  }
  if (user.id === me.id) redirect('/giris');
  refresh();
  return { done: 'E-posta değiştirildi ve oturumları kapatıldı.' };
}

export async function levelsStep(_: FormState, form: FormData): Promise<FormState> {
  const me = await administrator();
  const before = await savedLevels();
  const levels = structuredClone(before) as RoleLevels;
  const changes: string[] = [];
  for (const role of EDITABLE_ROLES) {
    for (const area of AREA_NAMES) {
      const level = levelsFor(area).find((name) => name === text(form, `${role}.${area}`));
      if (!level) return { error: 'Her bölüm için bir yetki seç.' };
      if (level !== before[role][area]) changes.push(`${role}.${area}:${before[role][area]}>${level}`);
      levels[role][area] = level;
    }
  }
  if (changes.length) {
    const payload = await payloadClient();
    await payload.updateGlobal({ slug: 'role-levels', data: { levels } });
    await log(await createLocalReq({ user: me }, payload), { action: 'levels-changed', details: changes.join(',') });
  }
  refresh();
  return { done: 'Kaydedildi. Yetkiler hemen geçerli.' };
}
