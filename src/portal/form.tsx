'use client';

import { useActionState } from 'react';
import { useFormStatus } from 'react-dom';
import { FoundProblems, Input, useProblems } from './field';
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
  const { found, check, changed } = useProblems();
  return (
    <form action={submit} onSubmit={(event) => { if (!check(event.currentTarget)) event.preventDefault(); }} onChange={changed} noValidate>
      {!(once && state.done) && (
        <>
          <FoundProblems value={found}>
            {email && <Input key={state.email} label={email.label} name="email" type="email" autoComplete="username" required defaultValue={state.email} autoFocus={email.autoFocus && !state.email} />}
            <fieldset disabled={readOnly}>{children}</fieldset>
          </FoundProblems>
        </>
      )}
      <div role="status" aria-live="polite">
        {state.error && <p className="rounded-lg bg-red-pale px-3.25 py-2.75 text-sm text-red">{state.error}</p>}
        {state.done && <p className="rounded-lg bg-green-pale px-3.25 py-2.75 text-sm text-green">{state.done}</p>}
      </div>
      {once && state.done ? after : !readOnly && <Submit quiet={quiet}>{button}</Submit>}
    </form>
  );
}

function Submit({ quiet, children }: { quiet?: boolean; children: React.ReactNode }) {
  const { pending } = useFormStatus();
  return <button className={quiet ? 'bg-white text-navy inset-ring-[1.5px] inset-ring-edge' : undefined} disabled={pending}>{pending ? 'Bekle…' : children}</button>;
}
