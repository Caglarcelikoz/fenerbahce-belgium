import type { Metadata } from 'next';
import { LANGUAGE_CODES } from '@/shared/languages/languages';
import { contentTexts, shell, siteLanguage } from '@/site/content';
import { pageMetadata } from '@/site/metadata';
import { sponsorsAndBenefits } from '@/site/sponsors/read';
import { Logo, Sponsors } from '@/site/sponsors/sponsors';

export async function generateMetadata(): Promise<Metadata> {
  const language = await siteLanguage();
  const [texts, { name }] = await Promise.all([contentTexts(language), shell(language)]);
  return pageMetadata({ path: '/avantajlar', language, languages: LANGUAGE_CODES, title: texts.bnTitle, description: texts.bnText, siteName: name });
}

export default async function BenefitsPage() {
  const language = await siteLanguage();
  const [texts, { benefits }] = await Promise.all([contentTexts(language), sponsorsAndBenefits(language)]);
  return (
    <main id="content" className="row-start-3 grid content-between gap-[clamp(32px,6vw,72px)] pt-[clamp(28px,5vw,60px)]">
      <div className="px-side max-sm:pb-2">
        <div className="mx-auto grid max-w-290 gap-8">
          <div className="grid gap-3">
            <h1>{texts.bnTitle}</h1>
            <p className="max-w-[60ch] text-lg">{texts.bnText}</p>
          </div>
          {benefits.length === 0 ? <p className="text-lg">{texts.bnEmpty}</p> : (
            <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {benefits.map(({ id, big, text, sponsor }) => (
                <li key={id} className="grid grid-cols-1 content-between gap-5 rounded-xl border-2 border-navy p-5 wrap-anywhere">
                  <div className="grid gap-1.5">
                    <p className="font-display text-[clamp(52px,6vw,72px)]/none font-extrabold" lang={big.language === language ? undefined : big.language}>{big.text}</p>
                    <p className="text-lg" lang={text.language === language ? undefined : text.language}>{text.text}</p>
                  </div>
                  <div className="flex items-center gap-4 border-t-2 border-navy pt-4">
                    {sponsor.logo && <Logo sponsor={{ ...sponsor, name: '', logo: sponsor.logo }} className="h-12 w-24 flex-none" sizes="96px" />}
                    <p><b className="font-semibold">{sponsor.name}</b><span className="block text-sm"><span lang={sponsor.sector.language === language ? undefined : sponsor.sector.language}>{sponsor.sector.text}</span>{sponsor.city && ` · ${sponsor.city}`}</span></p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
      <Sponsors language={language} />
    </main>
  );
}
