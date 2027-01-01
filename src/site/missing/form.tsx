'use client';

import { useState, useTransition } from 'react';
import { fieldsOf, type Missing, readMissing } from '@/shared/applications/missing';
import type { Problem as Mistake, Problems } from '@/shared/applications/read';
import type { FormTexts } from '@/shared/applications/texts';
import type { Option } from '@/shared/dropdown';
import { HOME_COUNTRY, type Province, provinceOf } from '@/shared/members/places';
import type { Language } from '@/shared/languages/languages';
import { Input, Select } from '@/site/join/fields';
import { type Chosen, FileField } from '@/site/join/file';
import { MISTAKES } from '@/site/join/mistakes';
import { Failure } from '@/shared/problem';
import { completeApplication } from './actions';

type Props = { link: string; language: Language; asked: Missing[]; firstName: string; country: string; texts: FormTexts; today: string; countries: Option[]; provinces: Record<Province, string> };

/** The same fields and rules as the application form, but only what the board asked for. */
export function MissingForm({ link, language, asked, firstName, country, texts, today, countries, provinces }: Props) {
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
    for (const name of fieldsOf(asked)) if (values[name] && (home || name !== 'province')) form.set(name, values[name]);
    for (const name of ['portrait', 'copy'] as const) if (files[name]) form.set(name, files[name].content, name);
    send(async () => {
      try {
        const answer = await completeApplication(form);
        if ('problems' in answer) point(answer.problems);
        else setEnd('done' in answer ? 'done' : 'expired');
      } catch {
        setError(texts.joFailed);
      }
    });
  }

  if (end) return <p role="status" className={end === 'done' ? 'rounded-lg border-2 border-navy px-4 py-3 text-lg font-semibold' : 'text-lg'}>{end === 'done' ? texts.miThanks : texts.rfExpired}</p>;
  const has = (name: Missing) => asked.includes(name);
  return (
    <form id="missing" onSubmit={submit} className="grid gap-5" noValidate>
      <p className="text-lg">{texts.miText.replace('{ad}', () => firstName)}</p>
      {has('name') && <><Input {...field('firstName', texts.joFirstName)} autoComplete="given-name" maxLength={80} /><Input {...field('lastName', texts.joLastName)} autoComplete="family-name" maxLength={80} /></>}
      {has('birthDate') && <Input {...field('birthDate', texts.joBirthDate)} type="date" autoComplete="bday" max={today} />}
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
      <div role="alert" className="empty:hidden">{error && <Failure>{error}</Failure>}</div>
      <button className="button min-h-13 cursor-pointer text-lg disabled:opacity-70" disabled={sending}>{sending ? texts.joSending : texts.rfSend}</button>
    </form>
  );
}
