'use server';

import { refresh } from 'next/cache';
import { redirect } from 'next/navigation';
import type { Problems } from '@/portal/field';
import { portalOnly } from '@/portal/portal-only';
import { payloadClient, requireLevel } from '@/portal/session';
import type { FormState } from '@/portal/sign-in/actions';
import { text } from '@/shared/form-data';
import { corrections, isSport, readMatch } from '@/shared/matches/correct';
import { type Facts, matchTitle, SOURCES } from '@/shared/matches/labels';
import { doubtTitle, factsOf, freeMatches, newMatch, takeInMatches, write } from '@/shared/matches/take-in';
import { finishTasks } from '@/shared/matches/tasks';

// Every function here can be called by anyone who knows its address, so each one checks for itself.

export type Saved = { done?: string; error?: string; problems?: Problems };

const idIn = (form: FormData, name = 'id') => (/^[1-9]\d{0,8}$/.test(text(form, name)) ? Number(text(form, name)) : 0);
const GONE = 'Bu kayıt bulunamadı. Sayfayı yenile.';

async function begin() {
  await portalOnly();
  const user = await requireLevel('tickets', 'edit');
  return { user, payload: await payloadClient() };
}

/** What the source of this match said last. */
async function sourceOf(payload: Awaited<ReturnType<typeof payloadClient>>, match: number) {
  const { docs: [source] } = await payload.find({ collection: 'match-sources', where: { match: { equals: match } }, sort: '-seenAt', limit: 1, depth: 0 });
  return source ? factsOf(source.data as object) : null;
}

export async function addMatchStep(_: Saved, form: FormData): Promise<Saved> {
  const { user, payload } = await begin();
  const [{ problems, facts }, sport] = [readMatch((name) => text(form, name)), text(form, 'sport')];
  if (!isSport(sport)) problems.sport = 'Bir branş seç.';
  if (Object.keys(problems).length || !isSport(sport)) return { problems };
  const { id } = await payload.create({ collection: 'matches', data: { sport, ...facts, title: matchTitle(facts), corrected: [], hidden: false }, user });
  redirect(`/maclar/${id}`);
}

export async function correctMatchStep(_: Saved, form: FormData): Promise<Saved> {
  const { user, payload } = await begin();
  const id = idIn(form);
  const match = id && (await payload.findByID({ collection: 'matches', id, depth: 0, disableErrors: true }));
  if (!match) return { error: GONE };
  const { problems, facts: now } = readMatch((name) => text(form, name));
  if (Object.keys(problems).length) return { problems };
  const { facts: first } = readMatch((name) => text(form, `first-${name}`));
  const { facts, corrected } = corrections({ first, now, present: factsOf(match), source: await sourceOf(payload, id) });
  await payload.update({ collection: 'matches', id, data: { ...facts, corrected, title: matchTitle(facts), hidden: text(form, 'hidden') === 'on', note: text(form, 'note').slice(0, 1000) || null }, user });
  refresh();
  return { done: 'Kaydedildi.' };
}

/** Every correction goes, and the match says what the source says. Hidden or not, and the note, stay. */
export async function backToSourceStep(_: FormState, form: FormData): Promise<FormState> {
  const { user, payload } = await begin();
  const id = idIn(form);
  const source = id ? await sourceOf(payload, id) : null;
  if (!source) return { error: GONE };
  await payload.update({ collection: 'matches', id, data: { ...source, corrected: [], title: matchTitle(source) }, user });
  refresh();
  return { done: 'Maç yeniden kaynağı izliyor.' };
}

export async function finishMatchTaskStep(_: FormState, form: FormData): Promise<FormState> {
  const { payload } = await begin();
  const id = idIn(form);
  if (!id) return { error: GONE };
  await finishTasks(payload, `/maclar/${id}`, text(form, 'title'));
  refresh();
  return {};
}

export async function refreshMatchesStep(): Promise<FormState> {
  const { payload } = await begin();
  const answer = await takeInMatches(payload, true);
  refresh();
  if (answer === 'failed') return { error: 'Bir kaynaktan bilgi alınamadı. Oradan gelen eski bilgiler kaldı.' };
  return { done: answer === 'done' ? 'Maçlar güncellendi.' : 'Maçlar az önce güncellendi veya kaynak kapalı. Beş dakika sonra yeniden dene.' };
}

/** The board says which match of ours this is, or that it is another one. */
export async function linkSourceStep(_: FormState, form: FormData): Promise<FormState> {
  const { payload } = await begin();
  const [id, chosen] = [idIn(form), text(form, 'match')];
  const source = id && (await payload.findByID({ collection: 'match-sources', id, depth: 0, disableErrors: true }));
  if (!source || source.match) return { error: GONE };
  const facts: Facts = factsOf(source.data as object);
  const { sport } = SOURCES[source.source];
  const present = chosen === 'new' ? null : (await freeMatches(payload, source.source)).find((one) => one.id === Number(chosen));
  if (present === undefined) return { error: 'Bir maç seç.' };
  const match = present?.id ?? (await newMatch(payload, sport, facts)).id;
  await payload.update({ collection: 'match-sources', id, data: { match } });
  if (present) await write(payload, match, facts, null);
  await finishTasks(payload, '/maclar', doubtTitle(facts));
  refresh();
  return { done: 'Kaydedildi.' };
}
