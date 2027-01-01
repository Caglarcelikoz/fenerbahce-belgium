'use client';

import { useEffect } from 'react';
import type { Language } from '@/shared/languages/languages';

// The same names as in public/sw.js.
const [CACHE, KEY] = ['card', '/card'];

/** Leaves a copy of the card on this phone, without a status, for when there is no connection. */
export function Keep({ language }: { language: Language }) {
  useEffect(() => {
    async function keep() {
      if (!('serviceWorker' in navigator)) return;
      await navigator.serviceWorker.register('/sw.js', { scope: `/${language}/uyem` });
      const copy = await fetch(`/${language}/uyem/kart/baglantisiz`, { cache: 'no-store' });
      if (copy.ok) await (await caches.open(CACHE)).put(KEY, copy);
    }
    keep().catch(() => {}); // the card itself works without it
  }, [language]);
  return null;
}

/** Whoever is signed out leaves no card behind. */
export function Forget() {
  useEffect(() => {
    if ('caches' in window) caches.delete(CACHE).catch(() => {});
  }, []);
  return null;
}
