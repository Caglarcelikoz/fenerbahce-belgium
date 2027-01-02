import Link from 'next/link';
import { eventTime } from '@/shared/events/events';
import type { Language } from '@/shared/languages/languages';
import { fill } from '@/shared/messages/messages';
import { money } from '@/shared/payments/money';
import { routeTo } from '@/shared/places';
import type { ContentTexts } from '@/shared/site-settings/content-texts';
import type { EventTexts } from '@/shared/site-settings/event-texts';
import { MatchRow } from '@/site/matches/match-row';
import { RichText } from '@/site/news/rich-text';
import { PosterBack, PosterDate } from './poster';
import type { EventPage } from './read';

type Props = {
  event: EventPage; /** Places left, null without a limit. */ free: number | null; texts: EventTexts; content: ContentTexts; language: Language;
  /** What leads to the form, as long as there is one. Only on small screens, where the form starts out of sight. */
  join?: string; link?: string; children?: React.ReactNode;
};

/** The poster with the facts beside it. The same two columns as the news, so the site stays one. */
export function EventArticle({ event, free, texts, content, language, join, link, children }: Props) {
  const { title, startsAt, place, address, price, membersOnly, registration, body, photos, match } = event;
  const lang = event.language === language ? undefined : event.language;
  const facts: [string, React.ReactNode][] = [
    [texts.evWhen, eventTime(startsAt, language)],
    [texts.evWhere, <>{place}{address && <span className="block font-normal"><span className="mr-2.5">{address}</span><a className="inline-flex min-h-11 items-center font-semibold" href={routeTo(address)} target="_blank" rel="noopener noreferrer">{texts.evRoute}</a></span>}</>],
    [texts.evPrice, price ? fill(texts.evEach, { tutar: money(price, language) }) : texts.evFree],
    ...(registration && free !== null ? [[texts.evSeats, free || texts.evFull] as [string, React.ReactNode]] : []),
  ];
  return (
    <article className="mx-auto grid max-w-290 items-start gap-x-14 gap-y-7 md:grid-cols-[minmax(300px,420px)_minmax(0,1fr)] md:px-side md:py-[clamp(28px,4vw,56px)]">
      <header className="relative h-[min(62svh,560px)] overflow-hidden bg-navy text-white md:sticky md:top-6 md:h-[min(640px,calc(100svh-48px))] md:rounded-[20px]">
        <PosterBack event={event} sizes="(min-width: 768px) 420px, 100vw" first>
          <PosterDate startsAt={startsAt} language={language} large />
          <h1 className="text-[clamp(38px,4.2vw,54px)]/none" lang={lang}>{title}</h1>
          {membersOnly && <p className="font-semibold text-yellow">{texts.evMembers}</p>}
        </PosterBack>
      </header>
      <div className="grid min-w-0 gap-8 max-md:px-side max-md:pb-10 md:py-4">
        <div className="grid gap-5">
          <dl className="grid gap-x-8 gap-y-4 border-t-2 border-navy pt-4 sm:grid-cols-2">
            {facts.map(([label, value]) => <div key={label} className="wrap-anywhere"><dt className="text-sm">{label}</dt><dd className="text-lg font-semibold">{value}</dd></div>)}
          </dl>
          {join && <a className="button min-h-13 justify-self-start bg-yellow text-lg text-navy hover:underline max-sm:w-full lg:hidden" href="#kayit">{join}</a>}
        </div>
        <div className="grid max-w-[66ch] grid-cols-[minmax(0,1fr)] gap-4.5 text-lg wrap-anywhere" lang={lang}><RichText nodes={body} photos={photos} texts={content} language={language} /></div>
        {match && <section aria-label={content.neMatch} className="rounded-xl border-2 border-navy px-5"><MatchRow match={match} texts={content} language={language} /></section>}
        {children}
        {link && (
          <p className="flex flex-wrap items-center gap-x-6 gap-y-3">
            <a className="inline-flex min-h-11 items-center font-semibold" href={`https://wa.me/?text=${encodeURIComponent(`${title}\n${link}`)}`} target="_blank" rel="noreferrer">{content.neShare}</a>
            <Link className="inline-flex min-h-11 items-center font-semibold" href={`/${language}/etkinlikler`} prefetch={false}>{texts.evAll}</Link>
          </p>
        )}
      </div>
    </article>
  );
}
