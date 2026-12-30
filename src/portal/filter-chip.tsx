'use client';

import Link from 'next/link';
import { useEffect, useId, useRef, useState } from 'react';
import { Icon } from './icon';

type Props = {
  label: string;
  /** What is chosen now. Empty when this filter does nothing. */
  value: string;
  /** The same list without this filter. */
  without: string;
  children: React.ReactNode;
};

/** A button that shows what it filters, and opens a small panel to choose something else. */
export function FilterChip({ label, value, without, children }: Props) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const id = useId();

  useEffect(() => {
    if (!open) return;
    const away = (event: Event) => { if (!box.current?.contains(event.target as Node)) setOpen(false); };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setOpen(false);
      button.current?.focus();
    };
    document.addEventListener('pointerdown', away);
    document.addEventListener('focusin', away);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', away);
      document.removeEventListener('focusin', away);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);

  /** Moves the panel back when it would stick out on the right. */
  const fit = (panel: HTMLDivElement | null) => {
    if (!panel) return;
    const over = panel.getBoundingClientRect().right - (document.documentElement.clientWidth - 16);
    if (over > 0) panel.style.left = `${-over}px`;
  };
  const close = () => { setOpen(false); button.current?.focus(); };

  return (
    <div ref={box} className="relative">
      <div className={`flex rounded-full ${value ? 'bg-navy text-white' : 'bg-white inset-ring inset-ring-edge hover:bg-back'}`}>
        <button ref={button} type="button" aria-expanded={open} aria-controls={open ? id : undefined} onClick={() => setOpen(!open)}
          className={`min-h-11 gap-1.5 rounded-full bg-transparent text-sm font-semibold ${value ? 'pr-1 pl-4 text-white' : 'pr-3 pl-4 text-navy'}`}>
          {value ? `${label}: ${value}` : label}
          {!value && <Icon name="down" />}
        </button>
        {value && <Link href={without} scroll={false} prefetch={false} aria-label={`${label} filtresini kaldır`} className="grid min-h-11 w-10 place-items-center rounded-full pr-1"><Icon name="close" /></Link>}
      </div>
      {open && (
        <div ref={fit} id={id} role="group" aria-label={label} onClick={(event) => { if ((event.target as Element).closest('a')) close(); }} onSubmit={close}
          className="absolute top-full left-0 z-10 mt-1.5 max-h-80 w-64 max-w-[calc(100vw-2rem)] overflow-y-auto rounded-xl border border-line bg-white p-1.5 shadow-[0_8px_24px_rgb(7_19_47/.16)]">
          {children}
        </div>
      )}
    </div>
  );
}
