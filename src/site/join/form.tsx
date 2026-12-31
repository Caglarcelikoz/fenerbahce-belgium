'use client';

import { useEffect, useRef, useState, useTransition } from 'react';
import { ADULT, ageOn, type ApplicantFees, feeFor, isBirthDate, type Problem as Mistake, type Problems, readApplication } from '@/shared/applications/read';
import type { FormTextKey, FormTexts } from '@/shared/applications/texts';
import type { Language } from '@/shared/languages/languages';
import { HOME_COUNTRY, type Province } from '@/shared/members/places';
import { money } from '@/shared/payments/money';
import type { AskedQuestion } from '@/site/content';
import { sendApplication } from './actions';
import { dropDraft, keepDraft, readDraft, type Values } from './draft';
import { Field, Input, Problem, Select } from './fields';
import { type Chosen, FileField } from './file';
import { ProvinceMap } from './map';

type Country = { value: string; label: string };
type Props = {
  language: Language; texts: FormTexts; today: string; mail: string; warning: string; bylawsPage: string; privacyPage: string;
  questions: AskedQuestion[]; fees: ApplicantFees; countries: { near: Country[]; others: Country[] }; provinces: Record<Province, string>;
};

const MISTAKES: Record<Mistake, FormTextKey> = {
  required: 'joRequired', email: 'joBadEmail', phone: 'joBadPhone', number: 'joBadNumber', date: 'joBadDate', age: 'joYoung', contact: 'joBadContact', same: 'joSameReference',
  self: 'joOwnReference', 'one-number': 'joNeedNumber', tick: 'joNeedTick', photo: 'joBadPhoto', copy: 'joBadCopy', large: 'joTooLarge',
};
const FIELDS = 'grid gap-x-5 gap-y-5 sm:grid-cols-2';

const Part = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <section className="grid gap-5 border-t-2 border-navy pt-6">
    <h2 className="font-display text-[34px]/none font-extrabold">{title}</h2>
    {children}
  </section>
);

export function ApplicationForm({ language, texts, today, mail, warning, bylawsPage, privacyPage, questions, fees, countries, provinces }: Props) {
  const [values, setValues] = useState<Values>({ country: HOME_COUNTRY });
  const [files, setFiles] = useState<{ portrait?: Chosen; copy?: Chosen }>({});
  const [problems, setProblems] = useState<Problems>({});
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [sending, send] = useTransition();
  const [, restore] = useTransition();
  const top = useRef<HTMLHeadingElement>(null);

  useEffect(() => restore(() => setValues((present) => ({ ...present, key: crypto.randomUUID(), ...readDraft() }))), []);
  useEffect(() => {
    if (!done) return;
    scrollTo({ top: 0 });
    top.current?.focus();
  }, [done]);

  const value = (name: string) => values[name] ?? '';
  const clear = (...names: string[]) => setProblems((present) => Object.fromEntries(Object.entries(present).filter(([name]) => !names.includes(name))));
  function change(name: string, typed: string) {
    const next = { ...values, [name]: typed };
    setValues(next);
    keepDraft(next);
    // Either number will do, so typing in one takes the remark at the other away.
    clear(...(name === 'tc-number' ? [name, 'belgian-number'] : [name]));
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
    // In the order of the page. Waits until the remarks are there, so they are read out as well.
    requestAnimationFrame(() => {
      const first = [...document.querySelectorAll<HTMLElement>('#application [id]')].find(({ id }) => found[id]);
      first?.scrollIntoView({ block: 'center' });
      first?.focus({ preventScroll: true });
    });
  }

  function submit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending) return;
    setError('');
    const { problems: found } = readApplication((name) => value(name).trim(), questions, today);
    for (const name of ['portrait', 'copy'] as const) if (!files[name]) found[name] = 'required';
    if (Object.keys(found).length) return point(found);

    const form = new FormData();
    const home = value('country') === HOME_COUNTRY;
    for (const [name, typed] of Object.entries(values)) if (name !== (home ? 'city' : 'province')) form.set(name, typed);
    form.set('lang', language);
    form.set('website', new FormData(event.currentTarget).get('website') ?? '');
    form.set('portrait', files.portrait!.content, 'portrait');
    form.set('copy', files.copy!.content, 'copy');
    send(async () => {
      try {
        const answer = await sendApplication(form);
        if ('done' in answer) {
          dropDraft();
          setDone(true);
        } else if ('problems' in answer) point(answer.problems);
        else setError(answer.error === 'too-many' ? texts.joTooMany : texts.joClosedText);
      } catch {
        setError(texts.joFailed); // the key stays the same, so trying again never gives a second application
      }
    });
  }

  if (done) {
    return (
      <div className="px-side py-[clamp(28px,6vw,72px)]">
        <div className="mx-auto grid max-w-150 gap-5">
          <h1 ref={top} tabIndex={-1} className="text-[clamp(38px,6vw,60px)] outline-none">{texts.joDoneTitle}</h1>
          <p role="status" className="text-lg">{texts.joDoneText.replace('{ad}', () => value('firstName').trim())}</p>
          <p>{texts.joFeeText}</p>
        </div>
      </div>
    );
  }

  const home = value('country') === HOME_COUNTRY;
  const birthDate = value('birthDate');
  const age = isBirthDate(birthDate, today) ? ageOn(birthDate, today) : null;
  const fee = age !== null && age >= ADULT ? feeFor(fees, { age, gender: value('gender') }) : null;
  const write = mail && <a className="font-semibold" href={`mailto:${mail}`}>{mail}</a>;

  return (
    <form id="application" onSubmit={submit} noValidate>
      <div className="border-b-8 border-yellow bg-navy px-side py-[clamp(24px,4vw,48px)] text-white [--focus:var(--yellow)]">
        <div className="mx-auto grid max-w-270 items-center gap-x-12 gap-y-7 md:grid-cols-2">
          <div className="grid gap-5">
            <h1 className="text-[clamp(42px,6vw,72px)]">{texts.joTitle}</h1>
            <p className="max-w-[56ch] text-lg">{texts.joIntro}</p>
            <div role="note" className="rounded-xl bg-yellow px-5 py-4 text-navy">
              <p className="font-semibold">{texts.joWarning}</p>
              <p className="text-sm whitespace-pre-line">{warning}</p>
            </div>
          </div>
          <div className="grid gap-4">
            <h2 className="font-display text-[34px]/none font-extrabold">{texts.joWhere}</h2>
            {home && <ProvinceMap label={texts.joMap} names={provinces} chosen={value('province')} choose={(province) => change('province', province)} />}
            {home && <p className="-mt-3 text-xs text-soft">© EuroGeographics</p>}
            <div className={FIELDS}>
              <Select {...field('country', texts.joCountry)}>
                {countries.near.map((country) => <option key={country.value} value={country.value}>{country.label}</option>)}
                <optgroup label={texts.joOthers}>{countries.others.map((country) => <option key={country.value} value={country.value}>{country.label}</option>)}</optgroup>
              </Select>
              {home ? (
                <Select {...field('province', texts.joProvince)}>
                  <option value="">{texts.joChoose}</option>
                  {Object.entries(provinces).sort(([, a], [, b]) => a.localeCompare(b, language)).map(([code, name]) => <option key={code} value={code}>{name}</option>)}
                </Select>
              ) : <span className="contents text-navy"><Input {...field('city', texts.joCity)} autoComplete="address-level2" maxLength={100} /></span>}
            </div>
          </div>
        </div>
      </div>

      <div className="px-side py-[clamp(28px,5vw,56px)]">
        <div className="mx-auto grid max-w-270 items-start gap-10 lg:grid-cols-[minmax(0,1fr)_300px]">
          <div className="grid gap-10">
            <Part title={texts.joYou}>
              <div className={FIELDS}>
                <Input {...field('firstName', texts.joFirstName)} autoComplete="given-name" maxLength={80} />
                <Input {...field('lastName', texts.joLastName)} autoComplete="family-name" maxLength={80} />
                <Input {...field('birthDate', texts.joBirthDate)} type="date" autoComplete="bday" max={today} problem={age !== null && age < ADULT ? texts.joYoung : mistake('birthDate')} />
                <Select {...field('gender', texts.joGender)} optional={texts.joOptional}>
                  <option value="">{texts.joNoGender}</option>
                  <option value="female">{texts.joFemale}</option><option value="male">{texts.joMale}</option><option value="other">{texts.joOther}</option>
                </Select>
                <Input {...field('email', texts.joEmail)} type="email" autoComplete="email" maxLength={254} />
                <Input {...field('phone', texts.joPhone)} type="tel" autoComplete="tel" maxLength={40} hint={texts.joPhoneHint} />
                <Input {...field('address', texts.joAddress)} autoComplete="street-address" maxLength={200} hint={texts.joAddressHint} wide />
                <Input {...field('occupation', texts.joOccupation)} autoComplete="organization-title" maxLength={100} hint={texts.joOccupationHint} />
                <Input {...field('congressNumber', texts.joCongress)} autoComplete="off" maxLength={40} optional={texts.joOptional} hint={texts.joCongressHint} />
              </div>
            </Part>

            <Part title={texts.joIdentity}>
              <p className="max-w-[65ch]">{texts.joOneNumber}</p>
              <div className={FIELDS}>
                <Input {...field('belgian-number', texts.joBelgian)} inputMode="numeric" autoComplete="off" maxLength={20} hint={texts.joBelgianHint} placeholder="00.00.00-000.00" />
                <Input {...field('tc-number', texts.joTurkish)} inputMode="numeric" autoComplete="off" maxLength={20} />
              </div>
              <details className="-mt-1">
                <summary className="flex min-h-11 cursor-pointer items-center font-semibold underline underline-offset-4">{texts.joNoNumber}</summary>
                <p>{texts.joNoNumberText} {write}</p>
              </details>
              <div className={FIELDS}>
                <FileField name="portrait" label={texts.joPortrait} hint={texts.joPortraitHint} texts={texts} problem={mistake('portrait')} chosen={files.portrait} choose={pick('portrait')} />
                <FileField name="copy" label={texts.joCopy} hint={texts.joCopyHint} notice={texts.joCopyNotice} pdf texts={texts} problem={mistake('copy')} chosen={files.copy} choose={pick('copy')} />
              </div>
            </Part>

            <Part title={texts.joReferences}>
              <p className="max-w-[65ch]">{texts.joReferencesHint}</p>
              {[0, 1].map((i) => (
                <fieldset key={i} className={FIELDS}>
                  <legend className="mb-3 font-semibold">{texts.joReference.replace('{no}', String(i + 1))}</legend>
                  <Input {...field(`referenceName${i}`, texts.joReferenceName)} autoComplete="off" maxLength={160} />
                  <Input {...field(`referenceContact${i}`, texts.joReferenceContact)} autoComplete="off" autoCapitalize="none" maxLength={254} />
                </fieldset>
              ))}
              {write && <p>{texts.joNoReferences} {write}</p>}
            </Part>

            {questions.length > 0 && (
              <Part title={texts.joQuestions}>
                <div className={FIELDS}>
                  {questions.map(({ id, kind, label, required, choices, names }) => {
                    const props = { ...field(`question-${id}`, label), optional: required ? undefined : texts.joOptional };
                    if (kind === 'text') return <Input key={id} {...props} maxLength={200} />;
                    if (kind === 'long') return <Field key={id} {...props} wide>{(area) => <textarea {...area} className={`${area.className} min-h-28 py-2.5`} maxLength={2000} value={props.value} onChange={({ currentTarget }) => change(props.name, currentTarget.value)} />}</Field>;
                    const options = kind === 'choice' ? choices.map((choice) => [choice, names[choice]]) : [['yes', texts.joYes], ['no', texts.joNo]];
                    return <Select key={id} {...props}><option value="">{texts.joChoose}</option>{options.map(([choice, name]) => <option key={choice} value={choice}>{name}</option>)}</Select>;
                  })}
                </div>
              </Part>
            )}

            <section className="grid gap-4 border-t-2 border-navy pt-6">
              {([['bylaws', texts.joBylaws, bylawsPage, texts.joBylawsLink], ['privacy', texts.joPrivacy, privacyPage, texts.joPrivacyLink]] as const).map(([name, label, page, link]) => (
                <div key={name} className="grid gap-1.5">
                  <label className="flex cursor-pointer items-start gap-3 text-lg">
                    <input id={name} type="checkbox" className="mt-1 size-6 flex-none accent-navy" checked={value(name) === 'on'} onChange={({ currentTarget }) => change(name, currentTarget.checked ? 'on' : '')} aria-required aria-invalid={mistake(name) ? true : undefined} aria-describedby={mistake(name) && `${name}-problem`} />
                    {label}
                  </label>
                  <a className="ml-9 inline-flex min-h-11 items-center justify-self-start text-sm" href={page} target="_blank" rel="noreferrer">{link}</a>
                  {mistake(name) && <Problem id={`${name}-problem`}>{mistake(name)!}</Problem>}
                </div>
              ))}
              {/* For programs that fill in every field they find. */}
              <div className="absolute -left-2500" aria-hidden="true"><label>Website<input name="website" tabIndex={-1} autoComplete="off" /></label></div>
            </section>
          </div>

          <aside className="grid gap-4 rounded-xl border-2 border-navy p-5 lg:sticky lg:top-6">
            <div role="status">
              <p>{texts.joFee}</p>
              {fee ? <p className="font-display text-[56px]/none font-extrabold tabular-nums">{money(fee.amount, language)}</p> : <p className="font-semibold">{texts.joFeeUnknown}</p>}
            </div>
            <p className="text-sm">{texts.joFeeText}</p>
            <div role="alert" className="empty:hidden">{error && <Problem>{error}</Problem>}</div>
            <button className="button cursor-pointer text-lg disabled:opacity-70" disabled={sending}>{sending ? texts.joSending : texts.joSend}</button>
          </aside>
        </div>
      </div>
    </form>
  );
}
