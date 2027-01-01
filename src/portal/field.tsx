'use client';

import { createContext, use, useId, useState } from 'react';
import { Problem } from '@/shared/problem';

// What is wrong with a field stands below it in our own words, never in a balloon of the browser.

export type Problems = Record<string, string>;
const Found = createContext<{ problems: Problems; clear: (name: string) => void }>({ problems: {}, clear: () => {} });

type Control = HTMLInputElement | HTMLTextAreaElement;
const isControl = (element: Element): element is Control => element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement;

function problemOf(field: Control) {
  const { validity, required, type, value } = field;
  if (!field.willValidate) return null;
  if (validity.badInput) return 'Tarihi tam yaz.';
  if (type === 'checkbox') return validity.valueMissing ? 'Devam etmek için bu kutuyu işaretle.' : null;
  if (required && !value.trim()) return field.ariaHidden ? 'Bir seçenek seç.' : 'Bu alanı doldur.'; // a list keeps its choice in a hidden field
  if (validity.typeMismatch) return 'E-posta adresini ad@ornek.com gibi yaz.';
  if (validity.tooShort) return `En az ${field.minLength} karakter yaz.`;
  if (validity.rangeOverflow) return 'Bugünden sonraki bir gün seçilemez.';
  return validity.valid ? null : 'Bu alan doğru değil.';
}

/** For a form with `noValidate`: `check` before sending, `point` for what the server found, and `found` around the fields. */
export function useProblems() {
  const [problems, setProblems] = useState<Problems>({});
  const clear = (name: string) => setProblems((present) => (name in present ? Object.fromEntries(Object.entries(present).filter(([other]) => other !== name)) : present));

  function point(form: HTMLFormElement, found: Problems) {
    setProblems(found);
    // Waits until the remarks are there, so they are read out as well.
    requestAnimationFrame(() => {
      const first = [...form.elements].filter(isControl).find(({ name }) => found[name]);
      first?.scrollIntoView({ block: 'center' });
      first?.focus({ preventScroll: true });
    });
  }
  function check(form: HTMLFormElement) {
    const found = Object.fromEntries([...form.elements].filter(isControl).flatMap((field) => { const problem = problemOf(field); return problem ? [[field.name, problem]] : []; }));
    point(form, found);
    return !Object.keys(found).length;
  }
  const changed = ({ target }: React.SyntheticEvent) => { if (target instanceof Element && isControl(target)) clear(target.name); };
  return { found: { problems, clear }, check, point, changed };
}

export const FoundProblems = Found.Provider;

/** The remark at one field, and what the field needs to have it read out. */
export function useProblem(name: string) {
  const { problems, clear } = use(Found);
  const id = useId();
  const problem = problems[name];
  return { clear: () => clear(name), aria: problem ? ({ 'aria-invalid': true, 'aria-describedby': id } as const) : {}, remark: problem && <Problem id={id}>{problem}</Problem> };
}

type Labelled = { name: string; label: string };

export function Input({ label, ...input }: Labelled & React.ComponentProps<'input'>) {
  const id = useId();
  const { aria, remark } = useProblem(input.name);
  return <div className="grid min-w-0 gap-1.25"><label htmlFor={id}>{label}</label><input {...input} {...aria} id={id} />{remark}</div>;
}

export function Area({ label, ...area }: Labelled & React.ComponentProps<'textarea'>) {
  const id = useId();
  const { aria, remark } = useProblem(area.name);
  return <div className="grid min-w-0 gap-1.25"><label htmlFor={id}>{label}</label><textarea {...area} {...aria} id={id} className="min-h-24 w-full rounded-[10px] border border-edge bg-white px-3.5 py-2 text-base/normal font-normal" />{remark}</div>;
}
