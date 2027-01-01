import Link from 'next/link';
import { type Language, LOCALES } from '@/shared/languages/languages';
import type { EventTexts } from '@/shared/site-settings/event-texts';
import { SitePhoto } from '@/site/news/photo';
import type { EventItem } from './read';

/** The day as large as on a poster, and the month below it. */
export function PosterDate({ startsAt, language, large }: { startsAt: string; language: Language; large?: boolean }) {
  const part = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(LOCALES[language], { ...options, timeZone: 'Europe/Brussels' }).format(new Date(startsAt));
  return (
    <time dateTime={startsAt} className="font-display font-extrabold text-yellow">
      <span className={`block tabular-nums ${large ? 'text-[120px]/[.8]' : 'text-[84px]/[.8]'}`}>{part({ day: 'numeric' }).replace(/\D/g, '')}</span>
      <span className={`block pt-2 ${large ? 'text-[34px]/none' : 'text-[26px]/none'}`}>{part({ month: 'long' })}</span>
    </time>
  );
}

const Stripes = () => <div className="absolute inset-x-0 top-0 h-1/3 bg-[repeating-linear-gradient(90deg,var(--yellow)_0_12.5%,var(--navy)_12.5%_25%)]" aria-hidden />;

/** What is on the photo stays readable on any photo: the lower part turns into the navy of the club. */
export const PosterBack = ({ event, sizes, first, children }: { event: EventItem; sizes: string; first?: boolean; children: React.ReactNode }) => (
  <>
    {event.photo ? <SitePhoto photo={{ ...event.photo, alt: '' }} sizes={sizes} className="absolute inset-0 size-full object-cover" first={first} /> : <Stripes />}
    <div className={`relative grid h-full content-end gap-3 px-5 pt-24 pb-5 ${event.photo ? 'bg-linear-to-t from-navy from-20% via-navy/80 via-55% to-transparent' : ''}`}>{children}</div>
  </>
);

/** One event in the list, as a poster that can be pressed as a whole. */
export const Poster = ({ event, texts, language, first }: { event: EventItem; texts: EventTexts; language: Language; first?: boolean }) => (
  <article className="group relative aspect-3/4 overflow-hidden rounded-2xl bg-navy text-white [--focus:var(--yellow)]">
    <PosterBack event={event} sizes="(min-width: 1080px) 370px, (min-width: 640px) 45vw, 92vw" first={first}>
      <PosterDate startsAt={event.startsAt} language={language} />
      <h2 className="font-display text-[36px]/none font-extrabold wrap-anywhere" lang={event.language === language ? undefined : event.language}>
        <Link href={`/${language}${event.path}`} prefetch={false} className="no-underline after:absolute after:inset-0 group-hover:underline focus-visible:outline-offset-0">{event.title}</Link>
      </h2>
      <p className="font-semibold">{event.place}{event.membersOnly && <span className="block text-yellow">{texts.evMembers}</span>}</p>
    </PosterBack>
  </article>
);
