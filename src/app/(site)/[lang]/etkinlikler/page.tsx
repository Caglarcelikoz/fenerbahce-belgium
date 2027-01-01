import type { Metadata } from 'next';
import Link from 'next/link';
import { LANGUAGE_CODES } from '@/shared/languages/languages';
import { eventTexts, shell, siteLanguage } from '@/site/content';
import { Poster } from '@/site/events/poster';
import { eventsList } from '@/site/events/read';
import { pageMetadata } from '@/site/metadata';
import { longDate } from '@/site/news/date';

export const dynamic = 'force-dynamic'; // what it shows is kept in `eventsList`; an event must leave the list once it is over

export async function generateMetadata(): Promise<Metadata> {
  const language = await siteLanguage();
  const [texts, { name }] = await Promise.all([eventTexts(language), shell(language)]);
  return pageMetadata({ path: '/etkinlikler', language, languages: LANGUAGE_CODES, title: texts.evTitle, description: texts.evText, siteName: name });
}

export default async function EventsPage() {
  const language = await siteLanguage();
  const [texts, { coming, past }] = await Promise.all([eventTexts(language), eventsList(language)]);
  return (
    <main id="content" className="row-start-3 px-side py-[clamp(28px,5vw,60px)]">
      <div className="mx-auto grid max-w-290 grid-cols-1 gap-8">
        <div className="grid gap-3">
          <h1>{texts.evTitle}</h1>
          <p className="max-w-[60ch] text-lg">{texts.evText}</p>
        </div>
        {coming.length ? (
          <ul className="grid gap-7 sm:grid-cols-2 lg:grid-cols-3">{coming.map((event, i) => <li key={event.id}><Poster event={event} texts={texts} language={language} first={i === 0} /></li>)}</ul>
        ) : <p className="text-lg">{texts.evEmpty}</p>}
        {past.length > 0 && (
          <section aria-labelledby="past" className="max-w-180">
            <h2 id="past" className="border-b-4 border-yellow pb-2 font-display text-[32px]/none font-extrabold">{texts.evPast}</h2>
            <ul>
              {past.map((event) => (
                <li key={event.id} className="grid gap-x-5 border-b border-navy/20 py-3 wrap-anywhere last:border-0 sm:grid-cols-[170px_minmax(0,1fr)] sm:items-center">
                  <time className="text-sm" dateTime={event.startsAt}>{longDate(event.startsAt, language)}</time>
                  <Link className="inline-flex min-h-11 items-center text-lg font-semibold" href={`/${language}${event.path}`} prefetch={false} lang={event.language === language ? undefined : event.language}>{event.title}</Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </main>
  );
}
