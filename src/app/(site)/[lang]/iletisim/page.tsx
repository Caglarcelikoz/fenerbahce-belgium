import type { Metadata } from 'next';
import { LANGUAGE_CODES } from '@/shared/languages/languages';
import { mapOf, routeTo } from '@/shared/places';
import { contentTexts, shell, siteLanguage } from '@/site/content';
import { pageMetadata } from '@/site/metadata';
import { Outside } from '@/site/outside/outside';

export async function generateMetadata(): Promise<Metadata> {
  const language = await siteLanguage();
  const [texts, { name }] = await Promise.all([contentTexts(language), shell(language)]);
  return pageMetadata({ path: '/iletisim', language, languages: LANGUAGE_CODES, title: texts.coTitle, description: texts.coText, siteName: name });
}

const HEADING = 'border-b-4 border-yellow pb-2 font-display text-[32px]/none font-extrabold';

export default async function ContactPage() {
  const language = await siteLanguage();
  const [texts, { legalName, address, visitors, email, socials }] = await Promise.all([contentTexts(language), shell(language)]);
  const key = process.env.GOOGLE_MAPS_KEY?.trim();
  const place = visitors && address;
  return (
    <main id="content" className="row-start-3 px-side py-[clamp(28px,5vw,60px)]">
      <div className="mx-auto grid max-w-290 grid-cols-1 gap-8">
        <div className="grid gap-3">
          <h1>{texts.coTitle}</h1>
          <p className="max-w-[60ch] text-lg">{texts.coText}</p>
        </div>
        <div className={`grid grid-cols-1 items-start gap-x-12 gap-y-10 ${place && key ? 'lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]' : ''}`}>
          <div className="grid gap-9 text-lg wrap-anywhere">
            {address && (
              <section className="grid gap-4" aria-labelledby="address">
                <h2 id="address" className={HEADING}>{texts.coAddress}</h2>
                <address className="not-italic"><b className="font-semibold">{legalName}</b><br />{address}</address>
                {place && (
                  <div className="grid justify-items-start gap-2">
                    <a className="button bg-navy text-white hover:underline" href={routeTo(place)} target="_blank" rel="noopener noreferrer">{texts.coRoute}</a>
                    <p className="text-sm">{texts.coRouteNote}</p>
                  </div>
                )}
              </section>
            )}
            {email && (
              <section className="grid gap-2" aria-labelledby="email">
                <h2 id="email" className={HEADING}>{texts.coEmail}</h2>
                <p><a className="inline-flex min-h-11 items-center font-semibold" href={`mailto:${email}`}>{email}</a></p>
              </section>
            )}
            {socials.length > 0 && (
              <section className="grid gap-2" aria-labelledby="follow">
                <h2 id="follow" className={HEADING}>{texts.coFollow}</h2>
                <ul className="flex flex-wrap gap-x-6">{socials.map(({ id, label, url }) => <li key={id}><a className="inline-flex min-h-11 items-center font-semibold" href={url} rel="me">{label}</a></li>)}</ul>
              </section>
            )}
          </div>
          {place && key && <Outside company="maps" src={mapOf(place, key, language)} title={texts.coMap} open={texts.coOpen} note={texts.coNote} keep={texts.ouKeep} icon="pin" className="min-h-90 lg:min-h-125" />}
        </div>
      </div>
    </main>
  );
}
