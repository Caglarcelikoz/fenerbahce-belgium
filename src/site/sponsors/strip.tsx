'use client';

import { useState } from 'react';

/** The moving board along the pitch. It can be stopped, and stands still for who asked their device for less movement. */
export function Strip({ seconds, stop, play, children }: { seconds: number; stop: string; play: string; children: React.ReactNode }) {
  const [still, setStill] = useState(false);
  return (
    <div className="relative overflow-hidden bg-[#0C0D12] py-2.25 [--focus:var(--yellow)]">
      <div className="flex w-max animate-board hover:[animation-play-state:paused] motion-reduce:animate-none" aria-hidden style={{ animationDuration: `${seconds}s`, ...(still && { animationPlayState: 'paused' }) }}>{children}</div>
      <button type="button" onClick={() => setStill(!still)} aria-label={still ? play : stop} className="absolute right-3 bottom-3 grid size-11 cursor-pointer place-items-center rounded-full border-2 border-white bg-navy text-white motion-reduce:hidden">
        <svg viewBox="0 0 24 24" className="size-5" fill="currentColor" aria-hidden><path d={still ? 'M7 4v16l13-8z' : 'M6 4h4v16H6zM14 4h4v16h-4z'} /></svg>
      </button>
    </div>
  );
}
