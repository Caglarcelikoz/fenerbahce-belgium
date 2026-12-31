'use client';

import { useEffect, useState } from 'react';

/** Copies a text and says so, also to a screen reader. */
export function Copy({ text, label, done, about, className }: { text: string; label: string; done: string; about: string; className: string }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 3000);
    return () => clearTimeout(timer);
  }, [copied]);
  return (
    <>
      {/* Where the browser refuses, the text next to it can still be selected. */}
      <button type="button" className={className} aria-label={`${label}: ${about}`} onClick={() => navigator.clipboard?.writeText(text).then(() => setCopied(true), () => undefined)}>{copied ? done : label}</button>
      <span className="sr-only" role="status">{copied && `${about}: ${done}`}</span>
    </>
  );
}
