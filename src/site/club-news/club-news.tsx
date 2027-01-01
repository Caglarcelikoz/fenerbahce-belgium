import type { Language } from '@/shared/languages/languages';
import { contentTexts } from '@/site/content';
import { longDate } from '@/site/news/date';
import { clubNews } from './read';

/** Headlines of the club, always in Turkish. Each leads to the article itself. Nothing when there are none. */
export async function ClubNews({ language, className = '' }: { language: Language; className?: string }) {
  const [items, texts] = await Promise.all([clubNews(), contentTexts(language)]);
  if (!items.length) return null;
  return (
    <section aria-labelledby="club-news" className={`rounded-xl bg-navy p-6 text-white [--focus:var(--yellow)] ${className}`}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 border-b-4 border-yellow pb-3">
        <h2 id="club-news" className="font-display text-[32px]/none font-extrabold">{texts.clTitle}</h2>
        <p className="text-sm text-soft">{texts.clNote}</p>
      </div>
      <ul>
        {items.map(({ id, title, link, date }) => (
          <li key={id} className="border-b border-white/25 last:border-0 last:*:pb-0">
            <a className="group grid gap-1 py-3.5 no-underline" href={link} target="_blank" rel="noopener">
              <span className="font-semibold wrap-anywhere group-hover:underline" lang="tr">{title} <span aria-hidden>↗</span></span>
              <time className="text-sm text-soft" dateTime={date}>{longDate(date, language)}</time>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
