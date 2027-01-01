'use client';

import { useState } from 'react';

/** Nothing is asked from YouTube before the visitor presses play. */
export function Video({ id, title, play, note }: { id: string; title: string; play: string; note: string }) {
  const [open, setOpen] = useState(false);
  if (open) return <iframe className="aspect-video w-full rounded-xl bg-navy" src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1`} title={title} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" />;
  return (
    <button type="button" onClick={() => setOpen(true)} className="grid aspect-video w-full cursor-pointer content-center justify-items-center gap-3 rounded-xl bg-navy p-4 text-center text-white [--focus:var(--yellow)]">
      <svg viewBox="0 0 64 64" className="size-16" aria-hidden="true"><circle cx="32" cy="32" r="32" fill="var(--yellow)" /><path d="M26 20v24l20-12z" fill="var(--navy)" /></svg>
      <b className="text-lg font-semibold">{title}</b>
      <span className="font-semibold underline underline-offset-4">{play}</span>
      <small className="text-sm text-soft max-sm:hidden">{note}</small>
    </button>
  );
}
