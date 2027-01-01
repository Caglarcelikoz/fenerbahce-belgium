import type { Metadata } from 'next';
import { LANGUAGE_CODES, LOCALES } from '@/shared/languages/languages';
import { contentTexts, shell, siteLanguage } from '@/site/content';
import { KEPT } from '@/site/cookies/kept';
import { pageMetadata } from '@/site/metadata';
import { Choices } from '@/site/outside/choices';

export async function generateMetadata(): Promise<Metadata> {
  const language = await siteLanguage();
  const [texts, { name }] = await Promise.all([contentTexts(language), shell(language)]);
  return pageMetadata({ path: '/cerezler', language, languages: LANGUAGE_CODES, title: texts.ckTitle, description: texts.ckText, siteName: name });
}

const HEADING = 'border-b-4 border-yellow pb-2 font-display text-[32px]/none font-extrabold';

export default async function CookiesPage() {
  const language = await siteLanguage();
  const texts = await contentTexts(language);
  const howLong = ({ time, until }: (typeof KEPT)[number]) => {
    const length = time ? new Intl.NumberFormat(LOCALES[language], { style: 'unit', unit: time[1], unitDisplay: 'long' }).format(time[0]) : '';
    return until ? texts[until].replace('{sure}', length) : length;
  };
  return (
    <main id="content" className="row-start-3 px-side py-[clamp(28px,5vw,60px)]">
      <div className="mx-auto grid max-w-205 grid-cols-1 gap-10">
        <div className="grid gap-3">
          <h1>{texts.ckTitle}</h1>
          <p className="max-w-[60ch] text-lg">{texts.ckText}</p>
        </div>
        <section className="grid gap-4" aria-labelledby="choices">
          <h2 id="choices" className={HEADING}>{texts.ckChoices}</h2>
          <p>{texts.ckChoicesText}</p>
          <Choices yes={texts.ckYes} no={texts.ckNo} stop={texts.ckStop} />
        </section>
        <section className="grid gap-2" aria-labelledby="kept">
          <h2 id="kept" className={HEADING}>{texts.ckList}</h2>
          <table className="w-full text-left max-sm:block">
            <thead className="max-sm:sr-only"><tr>{[texts.ckName, texts.ckWhy, texts.ckLong].map((head) => <th key={head} scope="col" className="border-b-2 border-navy py-2.5 pr-5 font-semibold">{head}</th>)}</tr></thead>
            <tbody className="max-sm:block">
              {KEPT.map((one) => (
                <tr key={one.name} className="border-b border-navy/20 align-top max-sm:grid max-sm:gap-1 max-sm:py-3">
                  <th scope="row" className="font-semibold whitespace-nowrap sm:py-3 sm:pr-5"><code>{one.name}</code></th>
                  <td className="sm:py-3 sm:pr-5">{texts[one.why]}</td>
                  <td className="max-sm:text-sm sm:w-48 sm:py-3">{howLong(one)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>
    </main>
  );
}
