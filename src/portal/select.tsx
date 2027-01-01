'use client';

import { useId } from 'react';
import { useProblem } from '@/portal/field';
import { Dropdown, type Look, type Option } from '@/shared/dropdown';

const LOOK: Look = {
  button: 'w-full min-w-0 justify-between gap-2 border border-edge bg-white pr-3 pl-3.5 text-left font-normal text-navy aria-expanded:border-navy disabled:cursor-not-allowed disabled:bg-[#E8EBF2] disabled:text-muted disabled:opacity-100',
  list: 'rounded-xl border border-line bg-white p-1.5 text-navy shadow-[0_8px_24px_rgb(7_19_47/.16)]',
  option: 'flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-lg px-3 py-1.5 text-sm font-normal data-active:bg-back aria-selected:font-semibold',
};

type Props = { name: string; label: string; options: readonly Option[]; defaultValue?: string; placeholder?: string; required?: boolean; /** The label is already on the screen in another way, as in a table. */ quiet?: boolean };

export function Select({ label, quiet, ...props }: Props) {
  const id = useId();
  const { aria, remark, clear } = useProblem(props.name);
  if (quiet) return <Dropdown {...props} look={LOOK} aria-label={label} />;
  return <div className="grid min-w-0 gap-1.25"><label htmlFor={id}>{label}</label><Dropdown {...props} {...aria} id={id} look={LOOK} change={clear} />{remark}</div>;
}
