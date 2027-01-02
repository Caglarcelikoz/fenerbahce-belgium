'use client';

import { unstable_rethrow } from 'next/navigation';
import { useState, useTransition } from 'react';
import type { Problems } from '@/shared/applications/read';
import type { FormTexts } from '@/shared/applications/texts';
import { fieldOfFamily, readRegistration } from '@/shared/events/events';
import type { Language } from '@/shared/languages/languages';
import { Failure } from '@/shared/problem';
import { type AskedQuestion, readAnswers } from '@/shared/questions/questions';
import { Input, Select } from '@/site/join/fields';
import { MISTAKES } from '@/site/join/mistakes';
import { Questions } from '@/site/join/questions';
import { joinEvent } from './actions';

type Words = Record<'places' | 'name' | 'email' | 'emailHint' | 'privacy' | 'send' | 'over' | 'tooMany' | 'notActive' | 'sent' | 'sentText' | 'waiting' | 'waitingText' | 'guests' | 'family' | 'familyText' | 'familyPick' | 'inactive', string>;
/** Someone of the family who can come along. */
export type Relative = { id: number; name: string; /** False when this event is for active members and they are not. */ may: boolean };
type Props = { event: number; language: Language; /** Somebody who is not signed in. */ guest: boolean; /** False for a member who is on the list already and only adds the family. */ self?: boolean; family?: Relative[]; perPerson: number; questions: AskedQuestion[]; texts: FormTexts; words: Words; privacyPage: string };

/** A member only says how many people are coming; a guest gives a name and an address as well. */
export function JoinForm({ event, language, guest, self = true, family = [], perPerson, questions, texts, words, privacyPage }: Props) {
  const [values, setValues] = useState<Record<string, string>>({ places: '1' });
  const [problems, setProblems] = useState<Problems>({});
  const [error, setError] = useState('');
  const [done, setDone] = useState<'registered' | 'waiting'>();
  const [sending, send] = useTransition();

  const value = (name: string) => values[name] ?? '';
  const coming = family.filter(({ id, may }) => may && value(`family-${id}`) === 'on');
  function change(name: string, typed: string) {
    setValues((present) => ({ ...present, [name]: typed }));
    setProblems((present) => Object.fromEntries(Object.entries(present).filter(([other]) => other !== name)));
  }
  const field = (name: string, label: string) => ({ name, label, value: value(name), change, problem: problems[name] && texts[MISTAKES[problems[name]]] });
  function point(found: Problems) {
    setProblems(found);
    setError(texts.joCheck);
    requestAnimationFrame(() => [...document.querySelectorAll<HTMLElement>('#kayit [id]')].find(({ id }) => found[id])?.focus());
  }

  function submit(submitted: React.SubmitEvent<HTMLFormElement>) {
    submitted.preventDefault();
    if (sending) return;
    setError('');
    const found: Problems = self ? readRegistration((name) => value(name).trim(), { questions, perPerson, guest }).problems : {};
    for (const { id } of coming) for (const name of readAnswers((field) => value(fieldOfFamily(id, field)).trim(), questions).missing) found[fieldOfFamily(id, name)] = 'required';
    if (!self && !coming.length) return setError(words.familyPick);
    if (Object.keys(found).length) return point(found);
    const form = new FormData(submitted.currentTarget); // with the field nobody sees
    for (const [name, typed] of Object.entries(values)) form.set(name, typed);
    form.set('event', String(event));
    form.set('lang', language);
    form.set('self', self ? 'yes' : 'no');
    form.set('family', coming.map(({ id }) => id).join(','));
    send(async () => {
      try {
        const answer = await joinEvent(form);
        if ('problems' in answer) point(answer.problems);
        else if ('state' in answer) setDone(answer.state);
        else setError({ closed: words.over, 'too-many': words.tooMany, 'sign-in': words.notActive, 'not-active': words.notActive }[answer.refused]);
      } catch (error) {
        unstable_rethrow(error); // on to the next page
        setError(texts.joFailed);
      }
    });
  }

  if (done) return (
    <div role="status" className="grid gap-2 rounded-xl border-2 border-navy px-5 py-4 wrap-anywhere">
      <p className="font-display text-[32px]/none font-extrabold">{done === 'registered' ? words.sent : words.waiting}</p>
      {done === 'waiting' && <p className="text-lg">{words.waitingText}</p>}
      <p className="text-lg">{words.sentText.replace('{eposta}', value('email').trim())}</p>
    </div>
  );
  return (
    <form onSubmit={submit} className="grid gap-5" noValidate>
      {guest && <div className="grid gap-5 sm:grid-cols-2"><Input {...field('name', words.name)} autoComplete="name" maxLength={160} /><Input {...field('email', words.email)} type="email" autoComplete="email" maxLength={254} hint={words.emailHint} /></div>}
      {self && perPerson > 1 && <div className="sm:max-w-70"><Select {...field('places', family.length ? words.guests : words.places)} options={Array.from({ length: perPerson }, (_, i) => [String(i + 1), String(family.length ? i : i + 1)] as const)} /></div>}
      {self && <Questions questions={questions} field={field} texts={texts} />}
      {family.length > 0 && (
        <fieldset className="grid gap-3">
          <legend className="pb-1 font-semibold">{words.family}</legend>
          <p className="text-sm">{words.familyText}</p>
          {family.map(({ id, name, may }) => (
            <div key={id} className="grid gap-4 rounded-xl border-2 border-navy px-4 py-2.5 wrap-anywhere">
              <label className={`flex min-h-8 items-center gap-3 text-lg ${may ? 'cursor-pointer' : ''}`}>
                <input type="checkbox" className="size-6 flex-none accent-navy" disabled={!may} checked={may && value(`family-${id}`) === 'on'} onChange={({ currentTarget }) => { change(`family-${id}`, currentTarget.checked ? 'on' : ''); setError(''); }} />
                <span>{name}{!may && <span className="block text-sm">{words.inactive}</span>}</span>
              </label>
              {questions.length > 0 && may && value(`family-${id}`) === 'on' && <div className="grid gap-4 pb-2"><Questions questions={questions} field={(field_, label) => field(fieldOfFamily(id, field_), label)} texts={texts} /></div>}
            </div>
          ))}
        </fieldset>
      )}
      {guest && <p className="text-sm">{words.privacy} <a className="inline-flex min-h-6 items-center" href={privacyPage} target="_blank" rel="noreferrer">{texts.joPrivacyLink}</a></p>}
      {/* For programs that fill in every field they find. */}
      <div className="absolute -left-2500" aria-hidden="true"><label>Website<input name="website" tabIndex={-1} autoComplete="off" /></label></div>
      <div role="alert" className="empty:hidden">{error && <Failure>{error}</Failure>}</div>
      <button className="button min-h-13 cursor-pointer justify-self-start text-lg disabled:opacity-70 max-sm:w-full" disabled={sending}>{sending ? texts.joSending : words.send}</button>
    </form>
  );
}
