'use server';

import { refresh } from 'next/cache';
import { text } from '@/shared/form-data';
import { portalOnly } from '@/portal/portal-only';
import { payloadClient, requireLevel } from '@/portal/session';
import type { FormState } from '@/portal/sign-in/actions';
import { renewCard } from '@/shared/card/code';
import { linkSent, makeLinks, withdrawLink } from '@/shared/member-access/activation';
import { linkByBoard, linkedTo, unlinkByBoard } from '@/shared/family/family';
import { numberIn } from '@/shared/family/rules';
import { finishTasks } from '@/shared/matches/tasks';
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

/** Without `anew` a link that still works stays as it is. */
export async function makeLinkStep(_: FormState, form: FormData): Promise<FormState> {
  const { me, payload, member } = await find(form);
  if (!member) return { error: 'Üye bulunamadı.' };
  const made = await makeLinks(payload, [member.id], me, text(form, 'anew') === 'yes');
  refresh();
  return made ? { done: 'Bağlantı hazır.' } : { error: 'Bu üye için bağlantı hazırlanamadı. Sayfayı yenile.' };
}

export async function withdrawLinkStep(_: FormState, form: FormData): Promise<FormState> {
  const { me, payload, member } = await find(form);
  if (!member) return { error: 'Üye bulunamadı.' };
  await withdrawLink(payload, member.id, me);
  refresh();
  return { done: 'Bağlantı geri alındı.' };
}

export async function linkSentStep(_: FormState, form: FormData): Promise<FormState> {
  const { payload, member } = await find(form);
  if (!member) return { error: 'Üye bulunamadı.' };
  await linkSent(payload, member.id);
  refresh();
  return { done: 'Not edildi.' };
}

/** For everyone who has no account and no link that works. */
export async function makeAllLinksStep(): Promise<FormState> {
  await portalOnly();
  const me = await requireLevel('members', 'edit');
  const payload = await payloadClient();
  const { docs } = await payload.find({ collection: 'members', where: { accountStatus: { not_equals: 'active' } }, pagination: false, depth: 0, select: {} });
  const made = await makeLinks(payload, docs.map(({ id }) => id), me);
  refresh();
  return { done: made ? `${made} bağlantı hazırlandı.` : 'Herkesin bağlantısı zaten hazır.' };
}

export async function linkFamilyStep(_: FormState, form: FormData): Promise<FormState> {
  const { me, payload, member } = await find(form);
  if (!member) return { error: 'Üye bulunamadı.' };
  const number = numberIn(text(form, 'number').slice(0, 30));
  const { docs: [other] } = number ? await payload.find({ collection: 'members', where: { memberNumber: { equals: number } }, limit: 1, depth: 0, select: { firstName: true, lastName: true } }) : { docs: [] };
  if (!other) return { error: 'Bu numarada bir üye yok. Numarayı BFBD12 gibi yaz.' };
  const problem = await linkByBoard(payload, member.id, other.id, me);
  if (problem) return { error: problem };
  refresh();
  return { done: `${other.firstName} ${other.lastName} bağlandı.` };
}

export async function unlinkFamilyStep(_: FormState, form: FormData): Promise<FormState> {
  const { me, payload, member } = await find(form);
  const link = Number(text(form, 'link'));
  if (!member || !(await linkedTo(payload, member.id)).some((person) => person.link === link)) return { error: 'Bu bağ artık yok. Sayfayı yenile.' };
  await unlinkByBoard(payload, link, me);
  refresh();
  return { done: 'Aile bağı kaldırıldı.' };
}

/** What the board still had to do for this member, such as helping someone who turned 18. */
export async function memberTaskStep(_: FormState, form: FormData): Promise<FormState> {
  const { payload, member } = await find(form);
  if (!member) return { error: 'Üye bulunamadı.' };
  await finishTasks(payload, `/uyeler/${member.id}`, text(form, 'title'));
  refresh();
  return { done: 'Tamamlandı.' };
}
