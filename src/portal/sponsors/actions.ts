'use server';

import { refresh } from 'next/cache';
import { text } from '@/shared/form-data';
import { storedDay, today } from '@/shared/members/periods';
import { readContribution } from '@/shared/sponsors/contributions';
import type { Problems } from '@/portal/field';
import { portalOnly } from '@/portal/portal-only';
import { payloadClient, requireLevel } from '@/portal/session';

export type Saved = { done?: string; error?: string; problems?: Problems };

/** Can be called by anyone who knows its address, so it checks for itself. Without `id` a new one. */
export async function saveContributionStep(_: Saved, form: FormData): Promise<Saved> {
  await portalOnly();
  const user = await requireLevel('payments', 'edit');
  const { problems, data } = readContribution((name) => text(form, name), today());
  if (Object.keys(problems).length) return { problems };
  const payload = await payloadClient();
  const id = Number(text(form, 'id')) || 0;
  const [sponsor, present] = await Promise.all([
    payload.findByID({ collection: 'sponsors', id: data.sponsor, depth: 0, disableErrors: true, select: {} }),
    id ? payload.findByID({ collection: 'sponsor-contributions', id, depth: 0, disableErrors: true }) : null,
  ]);
  if (!sponsor) return { problems: { sponsor: 'Bu sponsor artık yok.' } };
  if (id && !present) return { error: 'Bu kayıt bulunamadı. Sayfayı yenile.' };
  const saved = { ...data, paidOn: data.paidOn && storedDay(data.paidOn) };
  if (id) await payload.update({ collection: 'sponsor-contributions', id, data: saved, user });
  else await payload.create({ collection: 'sponsor-contributions', data: saved, user });
  refresh();
  return { done: 'Kaydedildi.' };
}
