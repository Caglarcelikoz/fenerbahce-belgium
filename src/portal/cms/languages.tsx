'use client';

import { useDocumentInfo, useEditDepth, useLocale } from '@payloadcms/ui';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { type Language, LANGUAGE_CODES, LANGUAGES_IN_TURKISH } from '@/shared/languages/languages';

/** The link asks before it drops unsaved text, because Payload watches every link on the page. */
export function Languages({ stated }: { stated?: boolean }) {
  const { code: now } = useLocale();
  const { id, collectionSlug, lastUpdateTime } = useDocumentInfo();
  const query = useSearchParams();
  const inDrawer = useEditDepth() > 1; // opened on top of another screen: a link would leave that one
  const [states, setStates] = useState<Partial<Record<Language, string>>>({});
  useEffect(() => {
    if (!stated || !id) return;
    const stop = new AbortController();
    fetch(`/api/${collectionSlug}/${id}?locale=all&depth=0&select[state]=true`, { signal: stop.signal })
      .then(async (answer) => { if (answer.ok) setStates((await answer.json()).state ?? {}); }).catch(() => {}); // without it the buttons still work
    return () => stop.abort();
  }, [stated, id, collectionSlug, lastUpdateTime]);
  if (inDrawer) return null;
  return (
    <nav className="languages" aria-label="Dil">
      {LANGUAGE_CODES.map((code) => (
        <Link key={code} href={`?${new URLSearchParams([...[...query].filter(([name]) => name !== 'locale'), ['locale', code]])}`} prefetch={false} scroll={false} aria-current={code === now ? 'true' : undefined}>
          {LANGUAGES_IN_TURKISH[code]}{states[code] === 'published' && <span role="img" aria-label="yayında">✓</span>}
        </Link>
      ))}
    </nav>
  );
}
