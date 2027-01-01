'use client';

import { unstable_rethrow } from 'next/navigation';
import { useState, useTransition } from 'react';
import { type Asked, fieldsOf, readMissing } from '@/shared/applications/missing';
import type { Problem as Mistake, Problems } from '@/shared/applications/read';
import type { FormTexts } from '@/shared/applications/texts';
import type { Option } from '@/shared/dropdown';
import { HOME_COUNTRY, type Province, provinceOf } from '@/shared/members/places';
import type { Language } from '@/shared/languages/languages';
import { Input, Select } from '@/site/join/fields';
import { type Chosen, FileField } from '@/site/join/file';
import { MISTAKES } from '@/site/join/mistakes';
import { Failure, Problem } from '@/shared/problem';
import type { Completed } from './actions';

type Props = {
  link: string; language: Language; asked: Asked[]; country: string; privacyPage?: string;
  save: (form: FormData) => Promise<Completed>;
  words: { intro: string; send: string; expired: string; thanks?: string; taken?: string };
  texts: FormTexts; today: string; countries: Option[]; provinces: Record<Province, string>;
};

/** The same fields and rules as the application form, but only what is asked. */
export function MissingForm({ link, language, asked, country, privacyPage, save, words, texts, today, countries, provinces }: Props) {
  const [values, setValues] = useState<Record<string, string>>({ country });
  const [files, setFiles] = useState<{ portrait?: Chosen; copy?: Chosen }>({});
  const [problems, setProblems] = useState<Problems>({});
  const [error, setError] = useState('');
  const [end, setEnd] = useState<'done' | 'expired'>();
  const [sending, send] = useTransition();

  const value = (name: string) => values[name] ?? '';
  const home = value('country') === HOME_COUNTRY;
  const clear = (...names: string[]) => setProblems((present) => Object.fromEntries(Object.entries(present).filter(([name]) => !names.includes(name))));
  function change(name: string, typed: string) {
    const province = name === 'postalCode' && home ? provinceOf(typed) : null;
    setValues({ ...values, [name]: typed, ...(province && { province }) });
    clear(name, ...(name === 'tc-number' ? ['belgian-number'] : []), ...(name === 'country' ? ['postalCode', 'province'] : []), ...(province ? ['province'] : []));
  }
  const mistake = (name: string) => problems[name] && texts[MISTAKES[problems[name]]];
  const field = (name: string, label: string) => ({ name, label, value: value(name), change, problem: mistake(name) });
  const pick = (name: 'portrait' | 'copy') => (chosen: Chosen | undefined, wrong?: Mistake) => {
    setFiles((present) => ({ ...present, [name]: chosen }));
    clear(name);
    if (wrong) setProblems((present) => ({ ...present, [name]: wrong }));
  };
  function point(found: Problems) {
    setProblems(found);
    setError(texts.joCheck);
    requestAnimationFrame(() => [...document.querySelectorAll<HTMLElement>('#missing [id]')].find(({ id }) => found[id])?.focus());
  }

  function submit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending) return;
    setError('');
    const { problems: found } = readMissing((name) => value(name).trim(), asked, { country }, today);
    for (const name of ['portrait', 'copy'] as const) if (asked.includes(name) && !files[name]) found[name] = 'required';
    if (Object.keys(found).length) return point(found);
    const form = new FormData();
    form.set('link', link);
    form.set('lang', language);
    for (const name of fieldsOf(asked)) if (values[name] && (home || name !== 'province')) form.set(name, values[name]);
    for (const name of ['portrait', 'copy'] as const) if (files[name]) form.set(name, files[name].content, name);
    send(async () => {
      try {
        const answer = await save(form);
        if ('problems' in answer) point(answer.problems);
        else if ('taken' in answer) setError(words.taken ?? '');
        else setEnd('done' in answer ? 'done' : 'expired');
      } catch (error) {
        unstable_rethrow(error); // on to the next page
        setError(texts.joFailed);
      }
    });
  }

  if (end) return <p role="status" className={end === 'done' ? 'rounded-lg border-2 border-navy px-4 py-3 text-lg font-semibold' : 'text-lg'}>{end === 'done' ? words.thanks : words.expired}</p>;
  const has = (name: Asked) => asked.includes(name);
  return (
    <form id="missing" onSubmit={submit} className="grid gap-5" noValidate>
      <p className="text-lg">{words.intro}</p>
      {has('name') && <><Input {...field('firstName', texts.joFirstName)} autoComplete="given-name" maxLength={80} /><Input {...field('lastName', texts.joLastName)} autoComplete="family-name" maxLength={80} /></>}
      {has('birthDate') && <Input {...field('birthDate', texts.joBirthDate)} type="date" autoComplete="bday" max={today} />}
      {has('gender') && <Select {...field('gender', texts.joGender)} placeholder={texts.joChoose} options={[['female', texts.joFemale], ['male', texts.joMale]]} />}
      {has('email') && <Input {...field('email', texts.joEmail)} type="email" autoComplete="email" maxLength={254} />}
      {has('phone') && <Input {...field('phone', texts.joPhone)} type="tel" autoComplete="tel" maxLength={40} hint={texts.joPhoneHint} />}
      {has('occupation') && <Input {...field('occupation', texts.joOccupation)} autoComplete="organization-title" maxLength={100} hint={texts.joOccupationHint} />}
      {has('address') && (
        <>
          <Select {...field('country', texts.joCountry)} options={countries} />
          <Input {...field('address', texts.joAddress)} autoComplete="address-line1" maxLength={200} />
          <Input {...field('postalCode', texts.joPostalCode)} autoComplete="postal-code" inputMode={home ? 'numeric' : undefined} autoCapitalize="characters" maxLength={12} />
          <Input {...field('city', texts.joCity)} autoComplete="address-level2" maxLength={100} />
          {home && <Select {...field('province', texts.joProvince)} placeholder={texts.joChoose} options={Object.entries(provinces).sort(([, a], [, b]) => a.localeCompare(b, language))} />}
        </>
      )}
      {has('number') && (
        <>
          <p>{texts.joOneNumber}</p>
          <Input {...field('belgian-number', texts.joBelgian)} inputMode="numeric" autoComplete="off" maxLength={20} hint={texts.joBelgianHint} placeholder="00.00.00-000.00" />
          <Input {...field('tc-number', texts.joTurkish)} inputMode="numeric" autoComplete="off" maxLength={20} />
        </>
      )}
      {has('portrait') && <FileField name="portrait" label={texts.joPortrait} hint={texts.joPortraitHint} texts={texts} problem={mistake('portrait')} chosen={files.portrait} choose={pick('portrait')} />}
      {has('copy') && <FileField name="copy" label={texts.joCopy} hint={texts.joCopyHint} notice={texts.joCopyNotice} pdf texts={texts} problem={mistake('copy')} chosen={files.copy} choose={pick('copy')} />}
      {has('privacy') && (
        <div className="grid gap-1.5">
          <label className="flex cursor-pointer items-start gap-3 text-lg">
            <input id="privacy" type="checkbox" className="mt-1 size-6 flex-none accent-navy aria-invalid:rounded-sm aria-invalid:outline-3 aria-invalid:outline-offset-1 aria-invalid:outline-red aria-invalid:focus-visible:outline-navy" checked={value('privacy') === 'on'} onChange={({ currentTarget }) => change('privacy', currentTarget.checked ? 'on' : '')} aria-required aria-invalid={mistake('privacy') ? true : undefined} aria-describedby={mistake('privacy') && 'privacy-problem'} />
            {texts.joPrivacy}
          </label>
          <a className="ml-9 inline-flex min-h-11 items-center justify-self-start text-sm" href={privacyPage} target="_blank" rel="noreferrer">{texts.joPrivacyLink}</a>
          {mistake('privacy') && <Problem id="privacy-problem">{mistake('privacy')!}</Problem>}
        </div>
      )}
      <div role="alert" className="empty:hidden">{error && <Failure>{error}</Failure>}</div>
      <button className="button min-h-13 cursor-pointer text-lg disabled:opacity-70" disabled={sending}>{sending ? texts.joSending : words.send}</button>
    </form>
  );
}
