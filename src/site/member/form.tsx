'use client';

import { useActionState } from 'react';
import { useFormStatus } from 'react-dom';
import type { Language } from '@/shared/languages/languages';
import type { Answer } from './actions';

type Props = {
  action: (state: Answer, form: FormData) => Promise<Answer>;
  language: Language;
  button: string;
  wait: string;
  errors: Partial<Record<NonNullable<Answer['error']>, string>>;
  /** Takes the place of the fields once it worked. */
  done?: string;
  email?: { label: string; autoFocus?: boolean };
  /** The field for the code sends the form by itself at the sixth digit. */
  code?: string;
  /** The secret of the link this page was opened with. */
  link?: string;
};

const FIELD = 'min-h-12.5 w-full rounded-lg border-2 border-navy bg-white px-3.5 text-lg font-normal';

export function Form({ action, language, button, wait, errors, done, email, code, link }: Props) {
  const [state, submit] = useActionState(action, {});
  if (state.done && done) return <p role="status" className="rounded-lg border-2 border-navy px-4 py-3 font-semibold">{done}</p>;
  return (
    <form action={submit} className="grid gap-4">
      <input type="hidden" name="lang" value={language} />
      {link && <input type="hidden" name="link" value={link} />}
      {email && (
        <label className="grid gap-1.5 font-semibold">
          {email.label}
          <input key={state.email} className={FIELD} name="email" type="email" autoComplete="email" required maxLength={254} defaultValue={state.email} autoFocus={email.autoFocus} aria-describedby="answer" />
        </label>
      )}
      {code && (
        <label className="grid gap-1.5 font-semibold">
          {code}
          <input
            className={`${FIELD} text-center text-[28px]! tracking-[.3em] tabular-nums`} name="code" inputMode="numeric" autoComplete="one-time-code" required maxLength={20} autoFocus aria-describedby="answer"
            onChange={({ currentTarget }) => currentTarget.value.replace(/\D/g, '').length === 6 && currentTarget.form?.requestSubmit()}
          />
        </label>
      )}
      <p id="answer" role="alert" className="font-semibold empty:hidden">{state.error && <span className="block border-l-6 border-yellow bg-navy px-4 py-3 text-white">{errors[state.error]}</span>}</p>
      <Send wait={wait}>{button}</Send>
    </form>
  );
}

export function Send({ wait, quiet, children, label }: { wait: string; quiet?: boolean; children: React.ReactNode; label?: string }) {
  const { pending } = useFormStatus();
  return <button className={quiet ? 'min-h-11 cursor-pointer rounded-lg border-2 border-navy bg-white px-4 text-sm font-semibold hover:bg-navy hover:text-white' : 'button cursor-pointer text-lg disabled:opacity-70'} disabled={pending} aria-label={label}>{pending ? wait : children}</button>;
}
