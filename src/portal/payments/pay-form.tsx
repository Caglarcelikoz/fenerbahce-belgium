'use client';

import { type FormEvent, startTransition, useActionState, useState } from 'react';
import { FoundProblems, Input, useProblem, useProblems } from '@/portal/field';
import type { FormState } from '@/portal/sign-in/actions';
import { dateText, type FeeType } from '@/shared/members/labels';
import { euro, METHODS } from '@/shared/payments/labels';
import { confirmationDay, feeOn, type FeeYear, minus, type Part, readAmount, settle, sum } from '@/shared/payments/rules';
import { payStep } from './actions';

type Props = {
  id: number;
  feeType: FeeType;
  years: FeeYear[];
  validUntil: string | null;
  /** What was paid towards the next period but is not enough yet. */
  open: Part[];
  /** Payments that count, to recognise the same one a second time. */
  known: { amount: number; paidOn: string }[];
  /** Days on which reversed payments were confirmed, when there is no period now. */
  reversed: string[];
  today: string;
  startOpen: boolean;
};

const EMPTY = { amount: null as string | null, paidOn: null as string | null, method: 'bank', second: false };

/** Shows in advance what the payment will do, with the same rules as the server. */
export function PayForm({ id, feeType, years, validUntil, open, known, reversed, today, startOpen }: Props) {
  const [shown, setShown] = useState(startOpen);
  const [typed, setTyped] = useState(EMPTY);
  const [state, submit, pending] = useActionState(async (before: FormState, form: FormData) => {
    const answer = await payStep(before, form);
    if (answer.done) {
      setTyped(EMPTY);
      setShown(false);
    }
    return answer;
  }, {});

  const paidOn = typed.paidOn ?? today;
  const expected = feeOn(years, feeType, paidOn);
  const before = settle(open, validUntil);
  const toPay = open.length ? before.missing : expected;
  const amountText = typed.amount ?? (toPay ? String(toPay).replace('.', ',') : '');
  const amount = readAmount(amountText);
  const same = !!amount && known.some((payment) => payment.amount === amount && payment.paidOn === paidOn);
  const outcome = amount && expected !== null ? settle([...open, { amount, expected, paidOn, confirmedOn: confirmationDay(paidOn, reversed, today) }], validUntil) : null;

  const { found, check, changed } = useProblems();

  // Not as the `action` of the form: React would then empty the fields after a mistake.
  const send = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!check(event.currentTarget)) return;
    const form = new FormData(event.currentTarget);
    startTransition(() => submit(form));
  };

  return (
    <div className="grid gap-3.5">
      <div role="status" aria-live="polite" className="empty:hidden">
        {state.done && !shown && <p className="rounded-lg bg-green-pale px-3.25 py-2.75 text-sm text-green">{state.done}</p>}
      </div>
      {!shown ? <button type="button" className="sm:justify-self-start" onClick={() => setShown(true)}>Ödeme gir</button> : (
        <FoundProblems value={found}><form onSubmit={send} onChange={changed} noValidate aria-label="Ödeme gir" className="rounded-xl bg-back p-4">
          <input type="hidden" name="id" value={id} />
          {open.length > 0 && <p className="text-sm">Aidat {euro(before.due)}. Şimdiye kadar {euro(sum(open.map((part) => part.amount)))} ödendi, <b>{euro(before.missing)} eksik</b>.</p>}
          <div className="fields">
            <Input label="Tutar (€)" name="amount" inputMode="decimal" autoComplete="off" required maxLength={9} value={amountText} onChange={(event) => setTyped({ ...typed, amount: event.target.value })} />
            <Input label="Ödeme tarihi" name="paidOn" type="date" required max={today} value={paidOn} onChange={(event) => setTyped({ ...typed, paidOn: event.target.value })} />
          </div>
          <fieldset>
            <legend className="sr-only">Yöntem</legend>
            <div className="flex flex-wrap gap-2">
              {Object.entries(METHODS).map(([value, label]) => (
                <label key={value} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-full bg-white px-4 inset-ring inset-ring-edge has-checked:bg-navy has-checked:text-white has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-[#2F6BFF]">
                  <input type="radio" name="method" value={value} className="sr-only" checked={typed.method === value} onChange={() => setTyped({ ...typed, method: value })} />{label}
                </label>
              ))}
            </div>
          </fieldset>
          <div aria-live="polite" className="text-sm">
            {expected === null && paidOn && <p>Bu tarih ve aidat türü için tutar girilmemiş. Önce aidat tutarlarını tamamla.</p>}
            {outcome && !outcome.period && <p><b>{euro(outcome.missing)} eksik kalır.</b> Ödeme kaydedilir ama üyelik dönemi başlamaz.</p>}
            {outcome?.period && <p>Üyelik dönemi: <b>{dateText(outcome.period.startsOn)} – {dateText(outcome.period.endsOn)}</b></p>}
            {outcome?.period && sum(outcome.support) > 0 && <p>Aidat {euro(minus(sum([...open.map((part) => part.amount), amount!]), sum(outcome.support)))}, kalan <b>{euro(sum(outcome.support))} destek</b> olarak yazılır.</p>}
          </div>
          {same && <Second checked={typed.second} change={(second) => setTyped({ ...typed, second })} />}
          <div role="status" aria-live="polite">{state.error && <p className="rounded-lg bg-red-pale px-3.25 py-2.75 text-sm text-red">{state.error}</p>}</div>
          <button disabled={pending}>{pending ? 'Bekle…' : 'Ödemeyi onayla'}</button>
        </form></FoundProblems>
      )}
    </div>
  );
}

function Second({ checked, change }: { checked: boolean; change: (checked: boolean) => void }) {
  const { aria, remark } = useProblem('second');
  return (
    <div className="grid gap-1.25">
      <label className="flex cursor-pointer items-start gap-2.5 rounded-lg bg-[#FFF3BF] p-3 text-[#5C4700]">
        <input type="checkbox" name="second" value="yes" required {...aria} className="mt-0.5 size-5 min-h-0 shrink-0" checked={checked} onChange={(event) => change(event.target.checked)} />
        Aynı gün aynı tutarda bir ödeme zaten kayıtlı. Bu gerçekten ikinci bir ödeme.
      </label>
      {remark}
    </div>
  );
}
