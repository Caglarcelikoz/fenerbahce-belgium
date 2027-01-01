'use client';

import { useEffect, useState } from 'react';
import type { LiveStatus } from './read';

type State = LiveStatus['state'];
type Props = { first: LiveStatus; address: string; texts: Record<State | 'until' | 'ended' | 'checked' | 'checking' | 'offline' | 'offlineText', string> };

const LOOK: Record<State, string> = { active: 'bg-green text-white', lapsed: 'bg-red text-white', deactivated: 'bg-red text-white', 'awaiting-payment': 'bg-yellow' };
const SIGN: Record<State, string> = { active: 'M5 13l4.5 4.5L19 7', lapsed: 'M6 6l12 12M18 6 6 18', deactivated: 'M6 6l12 12M18 6 6 18', 'awaiting-payment': 'M12 6v7M12 17.5v.1' };

/** Asks again whenever the card comes into view and every minute after that. What could not be checked is never shown as valid. */
export function Status({ first, address, texts }: Props) {
  const [now, setNow] = useState<LiveStatus | 'checking' | 'offline'>(first);

  useEffect(() => {
    let latest = 0;
    async function check() {
      const mine = ++latest;
      const show = (status: typeof now) => mine === latest && setNow(status);
      try {
        const answer = await fetch(address, { cache: 'no-store', signal: AbortSignal.timeout(8000) });
        if (answer.status === 401) return location.reload(); // signed out elsewhere
        show(answer.ok ? await answer.json() : 'offline');
      } catch {
        show('offline');
      }
    }
    function back() {
      if (document.hidden) return;
      setNow('checking');
      void check();
    }
    const restored = (event: PageTransitionEvent) => event.persisted && back();
    const offline = () => void (latest++, setNow('offline'));
    const timer = setInterval(() => !document.hidden && void check(), 60_000);
    void check();
    document.addEventListener('visibilitychange', back);
    window.addEventListener('pageshow', restored);
    window.addEventListener('online', back);
    window.addEventListener('offline', offline);
    return () => {
      latest++;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', back);
      window.removeEventListener('pageshow', restored);
      window.removeEventListener('online', back);
      window.removeEventListener('offline', offline);
    };
  }, [address]);

  const unknown = typeof now === 'string';
  return (
    <div role="status" className={`flex min-h-21 items-center gap-3.5 px-5 py-3 ${unknown ? 'bg-soft' : LOOK[now.state]}`}>
      {!unknown && <svg viewBox="0 0 24 24" width="36" height="36" className="flex-none" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={SIGN[now.state]} /></svg>}
      {unknown ? (
        <p><b className="text-lg/snug font-semibold">{texts[now]}</b>{now === 'offline' && <span className="block text-sm">{texts.offlineText}</span>}</p>
      ) : (
        <p>
          <b className="font-display text-[30px]/none font-extrabold">{texts[now.state]}</b>
          <span className="block text-sm">{[now.until && (now.state === 'active' ? texts.until : texts.ended).replace('{tarih}', now.until), texts.checked.replace('{saat}', now.at)].filter(Boolean).join(' · ')}</span>
        </p>
      )}
    </div>
  );
}
