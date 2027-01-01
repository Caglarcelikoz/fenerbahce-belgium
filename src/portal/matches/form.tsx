'use client';

import { type FormEvent, startTransition, useActionState } from 'react';
import { Area, FoundProblems, Input, useProblems } from '@/portal/field';
import { Select } from '@/portal/select';
import { isSport, readMatch, type Typed } from '@/shared/matches/correct';
import { MATCH_STATES, SPORTS } from '@/shared/matches/labels';
import { addMatchStep, correctMatchStep, type Saved } from './actions';

type Props = { first: Typed; /** A match that is there already. */ match?: { id: number; hidden: boolean; note: string } };

/** Adds a match, or corrects one that is there. */
export function MatchForm({ first, match }: Props) {
  const { found, point, changed } = useProblems();
  const [state, submit, pending] = useActionState(async (before: Saved, { form, data }: { form: HTMLFormElement; data: FormData }) => {
    const answer = await (match ? correctMatchStep : addMatchStep)(before, data);
    if (answer?.problems) point(form, answer.problems);
    return answer ?? {};
  }, {});
  const send = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const typed = (name: string) => String(data.get(name) ?? '').trim();
    const { problems } = readMatch(typed);
    if (!match && !isSport(typed('sport'))) problems.sport = 'Bir branş seç.';
    if (Object.keys(problems).length) return point(form, problems);
    startTransition(() => submit({ form, data }));
  };
  return (
    <form key={JSON.stringify(first)} onSubmit={send} onChange={changed} noValidate>
      <FoundProblems value={found}>
        {match && <><input type="hidden" name="id" value={match.id} />{Object.entries(first).map(([name, value]) => <input key={name} type="hidden" name={`first-${name}`} value={value} />)}</>}
        <div className="grid items-start gap-3.5 sm:grid-cols-2">
          {!match && <Select name="sport" label="Branş" options={Object.entries(SPORTS)} placeholder="Seç" />}
          <div className={match && 'sm:col-span-2'}><Input name="competition" label="Lig veya kupa" maxLength={100} defaultValue={first.competition} placeholder="Örnek: Türkiye Kupası" /></div>
          <Input name="home" label="Ev sahibi" maxLength={100} defaultValue={first.home} />
          <Input name="away" label="Deplasman takımı" maxLength={100} defaultValue={first.away} />
          <Input name="day" label="Gün" type="date" defaultValue={first.day} />
          <Input name="time" label="Belçika saati (belli değilse boş)" type="time" defaultValue={first.time} />
          <Input name="venue" label="Yer (boş kalabilir)" maxLength={200} defaultValue={first.venue} />
          <Select name="state" label="Durum" options={Object.entries(MATCH_STATES)} defaultValue={first.state} />
          <Input name="homeScore" label="Ev sahibinin skoru" inputMode="numeric" maxLength={3} defaultValue={first.homeScore} />
          <Input name="awayScore" label="Deplasman takımının skoru" inputMode="numeric" maxLength={3} defaultValue={first.awayScore} />
        </div>
        {match && (
          <>
            <Area name="note" label="Yönetim için not (sitede görünmez)" maxLength={1000} defaultValue={match.note} />
            <label className="flex min-h-11 items-center gap-2.5"><input type="checkbox" name="hidden" defaultChecked={match.hidden} className="size-5 min-h-0 flex-none" />Sitede gizle</label>
          </>
        )}
      </FoundProblems>
      <div role="status" aria-live="polite" className="empty:hidden">
        {state.error && <p className="rounded-lg bg-red-pale px-3.25 py-2.75 text-sm text-red">{state.error}</p>}
        {state.done && <p className="rounded-lg bg-green-pale px-3.25 py-2.75 text-sm text-green">{state.done}</p>}
      </div>
      <button disabled={pending}>{pending ? 'Bekle…' : match ? 'Kaydet' : 'Maçı ekle'}</button>
    </form>
  );
}
