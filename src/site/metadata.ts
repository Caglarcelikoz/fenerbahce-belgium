import type { Metadata } from 'next';
import { env } from '@/shared/env';
import { type Language, MAIN } from '@/shared/languages/languages';
import share from './share.jpg';

/**
 * Tells search engines which page this is and in which languages it really exists.
 * A page that only shows the Turkish text points to the Turkish page.
 */
export function pageMetadata({ path, language, languages, title, description, siteName, image }: { path: string; language: Language; languages: Language[]; title: string; description: string; siteName: string; image?: { url: string; width: number; height: number; alt: string } }): Metadata {
  const url = (code: Language) => new URL(`/${code}${path === '/' ? '' : path}`, env.siteUrl).href;
  const own = languages.includes(language);
  const canonical = url(own ? language : MAIN);
  return {
    title: `${title} | ${siteName}`,
    description,
    alternates: {
      canonical,
      languages: own ? { ...Object.fromEntries(languages.map((code) => [code, url(code)])), 'x-default': url(MAIN) } : undefined,
    },
    openGraph: { type: 'website', url: canonical, title, description, siteName, images: [image ?? { url: share.src, width: share.width, height: share.height, alt: 'Belçika Fenerbahçeliler Derneği' }], locale: { tr: 'tr_TR', nl: 'nl_BE', fr: 'fr_BE', en: 'en_GB' }[own ? language : MAIN] },
    twitter: { card: 'summary_large_image' },
  };
}
