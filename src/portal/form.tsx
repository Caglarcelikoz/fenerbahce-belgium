'use client';

import { useActionState } from 'react';
import { useFormStatus } from 'react-dom';
import type { FormState } from './sign-in/actions';

type Props = {
  action: (state: FormState, form: FormData) => Promise<FormState>;
  button: string;
  quiet?: boolean;
  /** Hide the fields once it worked, for a form that makes sense only once. */
  once?: boolean;
  /** Shows everything, but nothing can be changed or sent. */
  readOnly?: boolean;
  /** What the person typed as email address stays there after a mistake. */
  email?: { label: string; autoFocus?: boolean };
  children?: React.ReactNode;
  after?: React.ReactNode;
};

export function Form({ action, button, quiet, once, readOnly, email, children, after }: Props) {
  const [state, submit] = useActionState(action, {});
  return (
    <form action={submit}>
      {!(once && state.done) && (
        <>
          {email && (
            <label>
              {email.label}
              <input key={state.email} name="email" type="email" autoComplete="username" required defaultValue={state.email} autoFocus={email.autoFocus && !state.email} />
            </label>
          )}
          <fieldset disabled={readOnly}>{children}</fieldset>
        </>
      )}
      <div role="status" aria-live="polite">
        {state.error && <p className="rounded-lg bg-red-pale px-3.25 py-2.75 text-sm text-red">{state.error}</p>}
        {state.done && <p className="rounded-lg bg-green-pale px-3.25 py-2.75 text-sm text-green">{state.done}</p>}
      </div>
      {!!state.codes?.length && (
        <>
          <p><b>Kurtarma kodların.</b> E-posta çalışmazsa kod yerine birini yaz. Her biri bir kez çalışır. Şimdi güvenli bir yere yaz: bir daha gösterilmez.</p>
          <ul className="grid grid-cols-[repeat(auto-fit,minmax(150px,1fr))] gap-2 rounded-lg bg-back p-3.5 font-mono leading-[normal] font-semibold">{state.codes.map((code) => <li key={code}>{code}</li>)}</ul>
        </>
      )}
      {once && state.done ? after : !readOnly && <Submit quiet={quiet}>{button}</Submit>}
    </form>
  );
}

function Submit({ quiet, children }: { quiet?: boolean; children: React.ReactNode }) {
  const { pending } = useFormStatus();
  return <button className={quiet ? 'bg-white text-navy inset-ring-[1.5px] inset-ring-edge' : undefined} disabled={pending}>{pending ? 'Bekle…' : children}</button>;
}
