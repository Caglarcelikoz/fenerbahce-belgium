'use client';

import { useState, useTransition } from 'react';
import type { Problems } from '@/shared/applications/read';
import type { FormTexts } from '@/shared/applications/texts';
import type { Option } from '@/shared/dropdown';
import type { Language } from '@/shared/languages/languages';
import { HOME_COUNTRY, type Province, provinceOf } from '@/shared/members/places';
import { Input, Select } from '@/site/join/fields';
import { MISTAKES } from '@/site/join/mistakes';
import { Failure } from '@/shared/problem';
import { saveOwn } from './actions';

type Props = {
  first: Record<string, string>;
  /** The member this is about, when it is a child of whoever is signed in. */
  child?: number;
  language: Language;
  texts: FormTexts;
  words: Record<'language' | 'save' | 'saved', string>;
  countries: Option[];
  languages: Option[];
  provinces: Record<Province, string>;
};

/** What a member changes without the board. The server decides; it gives back what is wrong. */
export function ContactForm({ first, child, language, texts, words, countries, languages, provinces }: Props) {
  const [values, setValues] = useState(first);
  const [problems, setProblems] = useState<Problems>({});
  const [result, setResult] = useState<'' | 'saved' | 'check' | 'failed'>('');
  const [sending, send] = useTransition();
  const home = values.country === HOME_COUNTRY;

  function change(name: string, typed: string) {
    const province = name === 'postalCode' && home ? provinceOf(typed) : null;
    setValues({ ...values, [name]: typed, ...(province && { province }) });
    setProblems((present) => Object.fromEntries(Object.entries(present).filter(([field]) => field !== name && !(name === 'country' && field === 'postalCode') && !(field === 'province' && (province || name === 'country')))));
    setResult('');
  }
  const field = (name: string, label: string) => ({ name, label, value: values[name], change, problem: problems[name] && texts[MISTAKES[problems[name]]] });

  function submit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending) return;
    const form = new FormData();
    for (const [name, value] of Object.entries(values)) if (home || name !== 'province') form.set(name, value);
    if (child) form.set('child', String(child));
    send(async () => {
      try {
        const answer = await saveOwn(form);
        if ('signedOut' in answer) return location.reload();
        setProblems('problems' in answer ? answer.problems : {});
        setResult('done' in answer ? 'saved' : 'check');
        if ('problems' in answer) requestAnimationFrame(() => [...document.querySelectorAll<HTMLElement>('#contact [id]')].find(({ id }) => answer.problems[id])?.focus());
      } catch {
        setResult('failed');
      }
    });
  }

  return (
    <form id="contact" onSubmit={submit} className="grid gap-4" noValidate>
      <Input {...field('phone', texts.joPhone)} type="tel" autoComplete="tel" maxLength={40} hint={texts.joPhoneHint} />
      <Select {...field('country', texts.joCountry)} options={countries} placeholder={texts.joChoose} />
      <Input {...field('address', texts.joAddress)} autoComplete="address-line1" maxLength={200} />
      <div className="grid gap-4 sm:grid-cols-[150px_minmax(0,1fr)]">
        <Input {...field('postalCode', texts.joPostalCode)} autoComplete="postal-code" inputMode={home ? 'numeric' : undefined} autoCapitalize="characters" maxLength={12} />
        <Input {...field('city', texts.joCity)} autoComplete="address-level2" maxLength={100} />
      </div>
      {home && <Select {...field('province', texts.joProvince)} placeholder={texts.joChoose} options={Object.entries(provinces).sort(([, a], [, b]) => a.localeCompare(b, language))} />}
      <Select {...field('language', words.language)} options={languages} />
      <div role="status">
        {result === 'saved' ? <p className="rounded-lg border-2 border-navy px-4 py-3 font-semibold">{words.saved}</p> : result && <Failure>{result === 'check' ? texts.joCheck : texts.joFailed}</Failure>}
      </div>
      <p><button className="button cursor-pointer text-lg disabled:opacity-70" disabled={sending}>{sending ? texts.joSending : words.save}</button></p>
    </form>
  );
}
