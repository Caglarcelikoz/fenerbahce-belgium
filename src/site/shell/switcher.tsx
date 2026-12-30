'use client';

import { usePathname } from 'next/navigation';
import { LANGUAGE_CODES, LANGUAGES, type Language } from '@/shared/languages/languages';

/** The same page in another language. A full page load, because the whole frame changes. */
export function Switcher({ language, label }: { language: Language; label: string }) {
  const page = usePathname().replace(/^\/[^/]+/, '');
  return (
    <nav className="languages" aria-label={label}>
      {LANGUAGE_CODES.map((code) => (
        <a key={code} href={`/${code}${page}`} hrefLang={code} lang={code} title={LANGUAGES[code]} aria-label={LANGUAGES[code]} aria-current={code === language ? 'true' : undefined}>
          {code.toUpperCase()}
        </a>
      ))}
    </nav>
  );
}
