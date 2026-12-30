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
    <main id="content" className="home">
      {shown !== language && <Notice>{texts.notTranslated}</Notice>}
      <Scarves />
      <div className="text" lang={shown === language ? undefined : shown}>
        <h1>{pick(content.title, shown).text}</h1>
        <p>{pick(content.text, shown).text}</p>
      </div>
    </main>
  );
}
