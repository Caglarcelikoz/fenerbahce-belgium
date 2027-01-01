'use client';

import { type FormEvent, startTransition, useActionState, useState } from 'react';
import { FoundProblems, Input, useProblems } from '@/portal/field';
import { Select } from '@/portal/select';
import type { Option } from '@/shared/dropdown';
import { CONTRIBUTION_STATES, readContribution } from '@/shared/sponsors/contributions';
import { saveContributionStep, type Saved } from './actions';

type Props = { id?: number; sponsors: Option[]; first: { sponsor: string; year: string; amount: string; state: string; paidOn: string; agreed: string }; today: string };

/** Adds one, or changes one that is there. */
export function ContributionForm({ id, sponsors, first, today }: Props) {
  const { found, point, changed } = useProblems();
  const [round, setRound] = useState(0); // empties the form for the next one
  const [state, submit, pending] = useActionState(async (before: Saved, { form, data }: { form: HTMLFormElement; data: FormData }) => {
    const answer = await saveContributionStep(before, data);
    if (answer.problems) point(form, answer.problems);
    else if (answer.done && !id) setRound((present) => present + 1);
    return answer;
  }, {});

  const send = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const { problems } = readContribution((name) => String(data.get(name) ?? '').trim(), today);
    if (Object.keys(problems).length) return point(form, problems);
    startTransition(() => submit({ form, data }));
  };
  return (
    <form key={round} onSubmit={send} onChange={changed} noValidate className="grid gap-3.5">
      <FoundProblems value={found}>
        {id && <input type="hidden" name="id" value={id} />}
        <div className="grid items-start gap-3.5 sm:grid-cols-2">
          <Select name="sponsor" label="Sponsor" options={sponsors} defaultValue={first.sponsor} placeholder="Seç" />
          <Input name="year" label="Yıl" inputMode="numeric" maxLength={4} defaultValue={first.year} />
          <Input name="amount" label="Tutar (€)" inputMode="decimal" maxLength={8} defaultValue={first.amount} />
          <Select name="state" label="Durum" options={Object.entries(CONTRIBUTION_STATES)} defaultValue={first.state} />
          <Input name="paidOn" label="Ödeme tarihi (ödendiyse)" type="date" max={today} defaultValue={first.paidOn} />
          <Input name="agreed" label="Karşılığında (boş kalabilir)" maxLength={200} defaultValue={first.agreed} placeholder="Örnek: panoda logo" />
        </div>
      </FoundProblems>
      <div role="status" aria-live="polite" className="empty:hidden">
        {state.error && <p className="rounded-lg bg-red-pale px-3.25 py-2.75 text-sm text-red">{state.error}</p>}
        {state.done && <p className="rounded-lg bg-green-pale px-3.25 py-2.75 text-sm text-green">{state.done}</p>}
      </div>
      <div><button disabled={pending}>{pending ? 'Bekle…' : 'Kaydet'}</button></div>
    </form>
  );
}
