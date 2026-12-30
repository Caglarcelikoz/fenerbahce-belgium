'use client';

import { usePathname } from 'next/navigation';
import { LANGUAGE_CODES, LANGUAGES, type Language } from '@/shared/languages/languages';

/** The same page in another language. A full page load, because the whole frame changes. */
export function Switcher({ language, label }: { language: Language; label: string }) {
  const page = usePathname().replace(/^\/[^/]+/, '');
  return (
    <nav className="ml-auto flex text-xs text-soft lg:ml-0" aria-label={label}>
      {LANGUAGE_CODES.map((code) => (
        <a key={code} className="inline-flex min-h-11 min-w-7.5 items-center justify-center no-underline hover:underline aria-[current=true]:font-bold aria-[current=true]:text-yellow sm:min-w-8" href={`/${code}${page}`} hrefLang={code} lang={code} title={LANGUAGES[code]} aria-label={LANGUAGES[code]} aria-current={code === language ? 'true' : undefined}>
          {code.toUpperCase()}
        </a>
      ))}
    </nav>
  );
}
