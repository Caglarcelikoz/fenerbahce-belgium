'use server';

import { redirect } from 'next/navigation';
import { readRegistration } from '@/shared/events/events';
import { registrationOf, registrationPath } from '@/shared/events/link';
import { cancel, join, type Joined } from '@/shared/events/registrations';
import type { Problems } from '@/shared/applications/read';
import { text } from '@/shared/form-data';
import { isLanguage, type Language, MAIN } from '@/shared/languages/languages';
import { inTurkish } from '@/shared/questions/questions';
import { currentMember, payloadClient, siteOnly, sourceOf } from '@/site/member/session';
import { eventPage } from './read';

// Every function here can be called by anyone who knows its address, so each one checks for itself.

export type Answer = { problems: Problems } | Extract<Joined, { refused: string }> | { state: 'registered' | 'waiting' };

const languageOf = (form: FormData): Language => {
  const code = text(form, 'lang');
  return isLanguage(code) ? code : MAIN;
};

/** A member goes on to the registration itself. A guest finds it in the mail, which also proves the address. */
export async function joinEvent(form: FormData): Promise<Answer> {
  await siteOnly();
  if (text(form, 'website')) return { state: 'registered' }; // only a program fills this in
  const [language, me, id] = [languageOf(form), await currentMember(), Number(text(form, 'event'))];
  const event = Number.isInteger(id) && id > 0 && id < 1e9 ? await eventPage(language, id) : null;
  if (!event) return { refused: 'closed' };
  const { problems, answers, places, name, email } = readRegistration((field) => text(form, field), { questions: event.questions, perPerson: event.perPerson, guest: !me });
  if (Object.keys(problems).length) return { problems };
  const result = await join(await payloadClient(), { event: id, language, places, answers: inTurkish(answers, event.questions), who: me ? { member: me.member } : { name, email, source: await sourceOf() } });
  if ('refused' in result) return result;
  if (me) redirect(registrationPath(result.id, language));
  return { state: result.state };
}

/** The link is what gives access. For a member the session has to fit as well. */
export async function cancelRegistration(form: FormData) {
  await siteOnly();
  const [payload, id, language] = [await payloadClient(), registrationOf(text(form, 'link').slice(0, 100)), languageOf(form)];
  const registration = id && (await payload.findByID({ collection: 'event-registrations', id, depth: 0, disableErrors: true, select: { member: true } }));
  if (!registration || (registration.member && registration.member !== (await currentMember())?.member)) redirect(`/${language}/etkinlikler`);
  await cancel(payload, id);
  redirect(registrationPath(id, language));
}
