'use client';

import { useRef, useSyncExternalStore } from 'react';
import { allowed, COMPANIES, type Company, listen, withdraw } from './consent';

type Props = { yes: string; no: string; stop: string };

/** What this browser may load by itself, with one button to take it back. */
export function Choices({ yes, no, stop }: Props) {
  return <ul className="grid gap-3">{(Object.keys(COMPANIES) as Company[]).map((company) => <Choice key={company} company={company} yes={yes} no={no} stop={stop} />)}</ul>;
}

function Choice({ company, yes, no, stop }: Props & { company: Company }) {
  const kept = useSyncExternalStore(listen, () => allowed(company), () => false);
  const state = useRef<HTMLParagraphElement>(null);
  return (
    <li className="flex min-h-18 flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-navy px-5 py-3">
      <p ref={state} tabIndex={-1} role="status"><b className="font-semibold">{COMPANIES[company]}</b>: {kept ? yes : no}</p>
      {kept && <button type="button" className="button bg-navy text-white hover:underline" onClick={() => { withdraw(company); state.current?.focus(); }}>{stop}</button>}
    </li>
  );
}
