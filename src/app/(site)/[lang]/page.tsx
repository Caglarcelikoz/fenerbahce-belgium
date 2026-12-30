import type { Metadata } from 'next';
import { pick, translatedInto } from '@/shared/languages/languages';
import { home, shell, siteLanguage } from '@/site/content';
import { pageMetadata } from '@/site/metadata';
import { Notice } from '@/site/notice';
import { Scarves } from '@/site/scarves/scarves';

export async function generateMetadata(): Promise<Metadata> {
  const language = await siteLanguage();
  const [{ title, text }, { name }] = [await home(), await shell(language)];
  return pageMetadata({ path: '/', language, languages: translatedInto(title, text), siteName: name, title: pick(title, language).text, description: pick(text, language).text });
}

// The first look of the site. FB-21 builds the real homepage.
export default async function HomePage() {
  const language = await siteLanguage();
  const [content, { texts }] = [await home(), await shell(language)];
  // One language per page: never a Dutch title above a Turkish text.
  const shown = translatedInto(content.title, content.text).includes(language) ? language : 'tr';
  return (
    <main id="content" className="row-start-3 grid grid-rows-[auto_minmax(230px,1fr)_auto] overflow-hidden bg-yellow">
      {shown !== language && <Notice>{texts.notTranslated}</Notice>}
      <Scarves />
      <div className="row-start-3 grid grid-cols-1 items-end gap-x-10 gap-y-3.5 px-side pt-5 pb-[clamp(22px,4vh,44px)] sm:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]" lang={shown === language ? undefined : shown}>
        <h1>{pick(content.title, shown).text}</h1>
        <p className="max-w-[48ch] text-[clamp(16px,1.35vw,19px)]">{pick(content.text, shown).text}</p>
      </div>
    </main>
  );
}
