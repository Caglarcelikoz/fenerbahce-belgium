'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { allowed, type Company, listen, remember } from './consent';

type Props = { company: Company; src: string; /** Used after a press, for example to start a video. */ pressedSrc?: string; title: string; open: string; note: string; keep: string; icon: 'play' | 'pin'; allow?: string; className: string };

const ICONS = {
  play: <><circle cx="32" cy="32" r="32" fill="var(--yellow)" /><path d="M26 20v24l20-12z" fill="var(--navy)" /></>,
  pin: <><circle cx="32" cy="32" r="32" fill="var(--yellow)" /><path fillRule="evenodd" d="M32 14a13 13 0 0 0-13 13c0 9.5 13 23 13 23s13-13.5 13-23a13 13 0 0 0-13-13zm0 8a5 5 0 1 1 0 10 5 5 0 0 1 0-10z" fill="var(--navy)" /></>,
};

/** The one way in which something of another company gets on a page: it is asked for after a press, or after an earlier choice that was kept. */
export function Outside({ company, src, pressedSrc = src, title, open, note, keep, icon, allow, className }: Props) {
  const kept = useSyncExternalStore(listen, () => allowed(company), () => false);
  const [pressed, setPressed] = useState(false);
  const tick = useRef<HTMLInputElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  useEffect(() => {
    if (pressed) frame.current?.focus(); // the button is gone
  }, [pressed]);
  if (pressed || kept) return <iframe ref={frame} className={`${className} w-full rounded-xl bg-navy`} src={pressed ? pressedSrc : src} title={title} allow={allow} loading="lazy" />;
  function start() {
    setPressed(true);
    if (tick.current?.checked) remember(company);
  }
  return (
    <div className={`${className} grid w-full content-center justify-items-center gap-3 rounded-xl bg-navy p-5 text-center text-white [--focus:var(--yellow)]`}>
      <svg viewBox="0 0 64 64" className="size-14" aria-hidden="true">{ICONS[icon]}</svg>
      <b className="text-lg/snug font-semibold wrap-anywhere">{title}</b>
      <button type="button" className="button bg-yellow text-navy hover:underline" onClick={start}>{open}</button>
      <p className="max-w-[44ch] text-sm text-soft">{note}</p>
      <label className="flex min-h-11 cursor-pointer items-center gap-2.5 text-sm"><input ref={tick} type="checkbox" className="size-5 flex-none accent-yellow" />{keep}</label>
    </div>
  );
}
