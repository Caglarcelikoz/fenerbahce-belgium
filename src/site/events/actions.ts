'use server';

import { redirect } from 'next/navigation';
import { fieldOfFamily, MOST_FAMILY, readRegistration } from '@/shared/events/events';
import { registrationOf, registrationPath } from '@/shared/events/link';
import { cancel, type Joined, joinTogether } from '@/shared/events/registrations';
import type { Problems } from '@/shared/applications/read';
import { familyOf, holdOn } from '@/shared/family/family';
import { text } from '@/shared/form-data';
import { isLanguage, type Language, MAIN } from '@/shared/languages/languages';
import { inTurkish, readAnswers } from '@/shared/questions/questions';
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
  const payload = await payloadClient();
  const family = me ? text(form, 'family').split(',').map(Number).filter(Boolean).slice(0, MOST_FAMILY) : [];
  const known = family.length ? await familyOf(payload, me!.member) : [];
  if (!family.every((person) => known.some((relative) => relative.id === person))) return { refused: 'closed' };
  const self = !me || text(form, 'self') !== 'no'; // someone who is on the list already can still add the family
  if (!self && !family.length) return { problems: { family: 'required' } };

  const { questions, perPerson } = event;
  const own = self ? readRegistration((field) => text(form, field), { questions, perPerson, guest: !me }) : null;
  const others = family.map((member) => ({ member, ...readAnswers((field) => text(form, fieldOfFamily(member, field)), questions) }));
  const problems: Problems = { ...own?.problems, ...Object.fromEntries(others.flatMap(({ member, missing }) => missing.map((field) => [fieldOfFamily(member, field), 'required' as const]))) };
  if (Object.keys(problems).length) return { problems };
  const result = await joinTogether(payload, {
    event: id, language,
    people: [
      ...(own ? [{ places: own.places, answers: inTurkish(own.answers, questions), who: me ? { member: me.member } : { name: own.name, email: own.email, source: await sourceOf() } }] : []),
      ...others.map(({ member, answers }) => ({ places: 1, answers: inTurkish(answers, questions), who: { member, by: me!.member } })),
    ],
  });
  if ('refused' in result) return result;
  if (me) redirect(family.length ? `/${language}/uyem/etkinlikler` : registrationPath(result.id, language));
  return { state: result.state };
}

/** The link is what gives access. For a member the session has to fit as well. */
export async function cancelRegistration(form: FormData) {
  await siteOnly();
  const [payload, id, language] = [await payloadClient(), registrationOf(text(form, 'link').slice(0, 100)), languageOf(form)];
  const registration = id && (await payload.findByID({ collection: 'event-registrations', id, depth: 0, disableErrors: true, select: { member: true, registeredBy: true } }));
  if (!registration || (registration.member && !(await holdOn(payload, (await currentMember())?.member, registration)))) redirect(`/${language}/etkinlikler`);
  await cancel(payload, id);
  redirect(registrationPath(id, language));
}
