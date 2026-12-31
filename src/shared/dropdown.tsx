'use client';

import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';

export type Option = readonly [value: string, label: string];
/** Class names, because the site and the portal each have their own look. */
export type Look = { button: string; list: string; option: string };

type Props = {
  name: string;
  options: readonly Option[];
  look: Look;
  id?: string;
  /** Without `change` the list keeps its own choice, for a plain form. */
  value?: string;
  change?: (value: string) => void;
  defaultValue?: string;
  /** Shown while nothing is chosen. */
  placeholder?: string;
  required?: boolean;
} & Pick<React.AriaAttributes, 'aria-label' | 'aria-describedby' | 'aria-invalid' | 'aria-required'>;

const GAP = 6;
const HIGHEST = 342; // seven and a half options, so half a word shows that there are more
const icon = { viewBox: '0 0 20 20', width: 20, height: 20, fill: 'none', stroke: 'currentColor', strokeWidth: 1.75, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true, style: { flexShrink: 0 } } as const;

/**
 * A list to choose one thing from, drawn by us instead of by the browser. The focus stays on the button.
 * Follows the "select-only combobox" of the ARIA Authoring Practices Guide: arrows, Home, End, Enter, Escape, or the first letters.
 */
export function Dropdown({ name, options, look, id, value, change, defaultValue = '', placeholder = '', required, ...aria }: Props) {
  const own = useId();
  const buttonId = id ?? own;
  const [kept, keep] = useState(defaultValue);
  const [active, setActive] = useState<number | null>(null); // null while the list is closed
  const button = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const typed = useRef({ text: '', at: 0 });

  const chosen = value ?? kept;
  const position = options.findIndex(([option]) => option === chosen);
  const open = active !== null;

  // A form that is reset, as React does after sending, goes back to the first choice.
  useEffect(() => {
    const form = button.current?.form;
    const reset = () => keep(defaultValue);
    form?.addEventListener('reset', reset);
    return () => form?.removeEventListener('reset', reset);
  }, [defaultValue]);

  // On the top layer, so no table or card cuts it off. Above the button when there is more room.
  useLayoutEffect(() => {
    const [panel, anchor] = [list.current, button.current];
    if (!open || !panel || !anchor) return;
    const place = () => {
      const { top, bottom, left, width } = anchor.getBoundingClientRect();
      if (bottom < 0 || top > innerHeight) return setActive(null);
      const [above, below] = [top - 2 * GAP, innerHeight - bottom - 2 * GAP];
      const up = below < Math.min(panel.scrollHeight, HIGHEST) && above > below;
      const screen = document.documentElement.clientWidth;
      Object.assign(panel.style, {
        minWidth: `${width}px`, maxWidth: `${screen - 16}px`, maxHeight: `${Math.min(HIGHEST, up ? above : below)}px`,
        top: up ? 'auto' : `${bottom + GAP}px`, bottom: up ? `${innerHeight - top + GAP}px` : 'auto',
      });
      panel.style.left = `${Math.max(8, Math.min(left, screen - panel.offsetWidth - 8))}px`;
    };
    const away = ({ target }: Event) => { if (!panel.contains(target as Node) && !anchor.contains(target as Node)) setActive(null); };
    const moved = ({ target }: Event) => { if (target !== panel) place(); };
    panel.showPopover();
    place();
    document.addEventListener('pointerdown', away);
    document.addEventListener('scroll', moved, true);
    window.addEventListener('resize', place);
    return () => {
      document.removeEventListener('pointerdown', away);
      document.removeEventListener('scroll', moved, true);
      window.removeEventListener('resize', place);
    };
  }, [open]);

  useLayoutEffect(() => {
    const [panel, option] = [list.current, list.current?.children[active ?? -1] as HTMLElement | undefined];
    if (!panel || !option) return;
    if (option.offsetTop < panel.scrollTop) panel.scrollTop = option.offsetTop - GAP;
    else if (option.offsetTop + option.offsetHeight > panel.scrollTop + panel.clientHeight) panel.scrollTop = option.offsetTop + option.offsetHeight - panel.clientHeight + GAP;
  }, [active]);

  function choose(index: number) {
    const [next] = options[index] ?? [];
    setActive(null);
    button.current?.focus();
    if (next === undefined || next === chosen) return;
    keep(next);
    change?.(next);
  }

  function search(letter: string, now: number) {
    const text = now - typed.current.at < 700 ? typed.current.text + letter : letter;
    typed.current = { text, at: now };
    const low = (word: string) => word.toLocaleLowerCase(document.documentElement.lang);
    // The same letter again goes to the next one that starts with it.
    const same = [...text].every((one) => one === text[0]);
    const from = (active ?? Math.max(position, 0)) + (same ? 1 : 0);
    const found = options.map((_, i) => (from + i) % options.length).find((i) => low(options[i][1]).startsWith(low(same ? text[0] : text)));
    setActive(found ?? active ?? Math.max(position, 0));
  }

  function press(event: React.KeyboardEvent) {
    const { key } = event;
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const last = options.length - 1;
    const typing = event.timeStamp - typed.current.at < 700 && typed.current.text;
    if (key === 'Escape' && open) setActive(null);
    else if (key === 'ArrowDown') setActive(open ? Math.min(active + 1, last) : Math.max(position, 0));
    else if (key === 'ArrowUp') setActive(open ? Math.max(active - 1, 0) : Math.max(position, 0));
    else if (key === 'Home') setActive(0);
    else if (key === 'End') setActive(last);
    else if (key.length === 1 && (key !== ' ' || typing)) search(key, event.timeStamp);
    else return; // Enter and space click the button
    event.preventDefault();
  }

  return (
    <span style={{ position: 'relative', display: 'grid', minWidth: 0 }}>
      {/* Carries the choice into the form. When it is required the browser stops here and the button takes the focus. */}
      <input
        type={required ? 'text' : 'hidden'} name={name} value={chosen} onChange={() => {}} required={required} tabIndex={-1} aria-hidden="true" autoComplete="off"
        onFocus={() => button.current?.focus()} style={{ position: 'absolute', inset: 0, minHeight: 0, opacity: 0, pointerEvents: 'none' }}
      />
      <button
        {...aria} ref={button} id={buttonId} type="button" role="combobox" aria-haspopup="listbox" aria-expanded={open} aria-controls={open ? `${buttonId}-list` : undefined}
        aria-activedescendant={open ? `${buttonId}-${active}` : undefined} className={look.button} onKeyDown={press} onBlur={() => setActive(null)}
        // Safari does not focus a button by itself. A click without a pointer is Enter, space or a screen reader.
        onClick={({ detail }) => { button.current?.focus(); if (open && !detail) choose(active); else setActive(open ? null : Math.max(position, 0)); }}
      >
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{options[position]?.[1] ?? placeholder}{'\u200b'}</span>
        <svg {...icon}><path d="m5 7.5 5 5 5-5" /></svg>
      </button>
      {open && (
        <ul ref={list} id={`${buttonId}-list`} role="listbox" aria-labelledby={buttonId} popover="manual" className={look.list} style={{ position: 'fixed', inset: 'auto', margin: 0, overflowY: 'auto', overscrollBehavior: 'contain' }} onMouseDown={(event) => event.preventDefault()}>
          {options.map(([option, label], i) => (
            <li key={option} id={`${buttonId}-${i}`} role="option" aria-selected={option === chosen} data-active={i === active || undefined} data-value={option} className={look.option} onPointerMove={() => { if (i !== active) setActive(i); }} onClick={() => choose(i)}>
              {label}{option === chosen && <svg {...icon}><path d="m4.5 10.5 3.5 3.5 7.5-8" /></svg>}
            </li>
          ))}
        </ul>
      )}
    </span>
  );
}
