import Link from 'next/link';
import type { Language } from '@/shared/languages/languages';
import { CATEGORY_TEXTS } from '@/shared/news/news';
import type { ContentTexts } from '@/shared/site-settings/content-texts';
import { EventRow } from '@/site/events/event-row';
import { MatchRow } from '@/site/matches/match-row';
import { longDate } from './date';
import { SitePhoto } from './photo';
import type { Article } from './read';
import { RichText } from './rich-text';

/** Design D: the photo stands upright with the title on it, as in a story, and the text next to or under it. */
export function NewsArticle({ article, texts, language, link }: { article: Article; texts: ContentTexts; language: Language; link: string }) {
  const { title, photo, category, date, body, photos, match, event } = article;
  const lang = article.language === language ? undefined : article.language;
  return (
    <article className="mx-auto grid max-w-290 items-start gap-x-14 gap-y-7 md:grid-cols-[minmax(300px,420px)_minmax(0,1fr)] md:px-side md:py-[clamp(28px,4vw,56px)]">
      <header className="relative grid h-[min(72svh,620px)] overflow-hidden bg-navy text-white md:sticky md:top-6 md:h-[min(680px,calc(100svh-48px))] md:rounded-[20px]">
        {photo && <SitePhoto photo={photo} sizes="(min-width: 768px) 420px, 100vw" className="absolute inset-0 size-full object-cover" first />}
        <div className="relative grid content-end gap-2.5 bg-linear-to-t from-navy from-15% via-navy/75 via-45% to-transparent to-80% px-side pt-30 pb-7 md:px-6.5">
          <p className="font-semibold text-yellow">{texts[CATEGORY_TEXTS[category]]} · <time dateTime={date}>{longDate(date, language)}</time></p>
          <h1 className="text-[clamp(38px,4.2vw,50px)]/none" lang={lang}>{title}</h1>
        </div>
      </header>
      <div className="grid min-w-0 gap-8 max-md:px-side max-md:pb-10 md:py-4">
        <div className="grid max-w-[66ch] grid-cols-[minmax(0,1fr)] gap-4.5 text-lg wrap-anywhere" lang={lang}><RichText nodes={body} photos={photos} texts={texts} language={language} /></div>
        {match && <section aria-label={texts.neMatch} className="rounded-xl border-2 border-navy px-5"><MatchRow match={match} texts={texts} language={language} /></section>}
        {event && <EventRow event={event} language={language} />}
        <p className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <a className="button" href={`https://wa.me/?text=${encodeURIComponent(`${title}\n${link}`)}`} target="_blank" rel="noreferrer">{texts.neShare}</a>
          <Link className="inline-flex min-h-11 items-center font-semibold" href={`/${language}/haberler`} prefetch={false}>{texts.neAll}</Link>
        </p>
      </div>
    </article>
  );
}
