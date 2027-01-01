'use client';

import { unstable_rethrow } from 'next/navigation';
import { useState, useTransition } from 'react';
import type { Problems } from '@/shared/applications/read';
import type { FormTexts } from '@/shared/applications/texts';
import { readRegistration } from '@/shared/events/events';
import type { Language } from '@/shared/languages/languages';
import { Failure } from '@/shared/problem';
import type { AskedQuestion } from '@/shared/questions/questions';
import { Input, Select } from '@/site/join/fields';
import { MISTAKES } from '@/site/join/mistakes';
import { Questions } from '@/site/join/questions';
import { joinEvent } from './actions';

type Words = Record<'places' | 'name' | 'email' | 'emailHint' | 'privacy' | 'send' | 'over' | 'tooMany' | 'notActive' | 'sent' | 'sentText' | 'waiting' | 'waitingText', string>;
type Props = { event: number; language: Language; /** Somebody who is not signed in. */ guest: boolean; perPerson: number; questions: AskedQuestion[]; texts: FormTexts; words: Words; privacyPage: string };

/** A member only says how many people are coming; a guest gives a name and an address as well. */
export function JoinForm({ event, language, guest, perPerson, questions, texts, words, privacyPage }: Props) {
  const [values, setValues] = useState<Record<string, string>>({ places: '1' });
  const [problems, setProblems] = useState<Problems>({});
  const [error, setError] = useState('');
  const [done, setDone] = useState<'registered' | 'waiting'>();
  const [sending, send] = useTransition();

  const value = (name: string) => values[name] ?? '';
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
    const { problems: found } = readRegistration((name) => value(name).trim(), { questions, perPerson, guest });
    if (Object.keys(found).length) return point(found);
    const form = new FormData(submitted.currentTarget); // with the field nobody sees
    for (const [name, typed] of Object.entries(values)) form.set(name, typed);
    form.set('event', String(event));
    form.set('lang', language);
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
      {perPerson > 1 && <div className="sm:max-w-70"><Select {...field('places', words.places)} options={Array.from({ length: perPerson }, (_, i) => [String(i + 1), String(i + 1)] as const)} /></div>}
      <Questions questions={questions} field={field} texts={texts} />
      {guest && <p className="text-sm">{words.privacy} <a className="inline-flex min-h-6 items-center" href={privacyPage} target="_blank" rel="noreferrer">{texts.joPrivacyLink}</a></p>}
      {/* For programs that fill in every field they find. */}
      <div className="absolute -left-2500" aria-hidden="true"><label>Website<input name="website" tabIndex={-1} autoComplete="off" /></label></div>
      <div role="alert" className="empty:hidden">{error && <Failure>{error}</Failure>}</div>
      <button className="button min-h-13 cursor-pointer justify-self-start text-lg disabled:opacity-70 max-sm:w-full" disabled={sending}>{sending ? texts.joSending : words.send}</button>
    </form>
  );
}
