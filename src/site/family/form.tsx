'use client';

import { useState, useTransition } from 'react';
import { Failure } from '@/shared/problem';
import { Input } from '@/site/join/fields';
import { askFamily } from './actions';

type Words = Record<'number' | 'surname' | 'send' | 'wait' | 'sent' | 'tooMany' | 'required' | 'failed', string>;

/** Asks another adult. What is said afterwards is the same whether or not that member exists. */
export function AskForm({ words }: { words: Words }) {
  const [values, setValues] = useState<Record<string, string>>({ number: '', surname: '' });
  const [missing, setMissing] = useState<string[]>([]);
  const [result, setResult] = useState<'' | 'sent' | 'too-many' | 'failed'>('');
  const [sending, send] = useTransition();

  function change(name: string, typed: string) {
    setValues((present) => ({ ...present, [name]: typed }));
    setMissing((present) => present.filter((other) => other !== name));
    setResult('');
  }
  const field = (name: string, label: string) => ({ name, label, value: values[name], change, problem: missing.includes(name) ? words.required : undefined });

  function submit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending) return;
    const empty = Object.keys(values).filter((name) => !values[name].trim());
    setMissing(empty);
    if (empty.length) return document.getElementById(empty[0])?.focus();
    const form = new FormData();
    for (const [name, value] of Object.entries(values)) form.set(name, value);
    send(async () => {
      try {
        const answer = await askFamily(form);
        if (answer === 'signed-out') return location.reload();
        setResult(answer);
        if (answer === 'sent') setValues({ number: '', surname: '' });
      } catch {
        setResult('failed');
      }
    });
  }

  return (
    <form onSubmit={submit} className="grid gap-4" noValidate>
      <div className="grid gap-4 sm:grid-cols-2">
        <Input {...field('number', words.number)} autoComplete="off" autoCapitalize="characters" maxLength={30} placeholder="BFBD12" />
        <Input {...field('surname', words.surname)} autoComplete="off" maxLength={100} />
      </div>
      <div role="status" className="empty:hidden">{result === 'sent' ? <p className="rounded-lg border-2 border-navy px-4 py-3 font-semibold">{words.sent}</p> : result && <Failure>{result === 'too-many' ? words.tooMany : words.failed}</Failure>}</div>
      <p><button className="button cursor-pointer text-lg disabled:opacity-70" disabled={sending}>{sending ? words.wait : words.send}</button></p>
    </form>
  );
}
