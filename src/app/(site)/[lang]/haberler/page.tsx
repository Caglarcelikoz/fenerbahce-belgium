import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { LANGUAGE_CODES } from '@/shared/languages/languages';
import { CATEGORY_TEXTS } from '@/shared/news/news';
import { ClubNews } from '@/site/club-news/club-news';
import { clubNews } from '@/site/club-news/read';
import { contentTexts, shell, siteLanguage } from '@/site/content';
import { pageMetadata } from '@/site/metadata';
import { longDate } from '@/site/news/date';
import { SitePhoto } from '@/site/news/photo';
import { newsList } from '@/site/news/read';

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

async function pageNumber(searchParams: Props['searchParams']) {
  const { sayfa = '1' } = await searchParams;
  return typeof sayfa === 'string' && /^[1-9]\d{0,3}$/.test(sayfa) ? Number(sayfa) : notFound();
}
const pathOf = (page: number) => (page > 1 ? `/haberler?sayfa=${page}` : '/haberler');

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const language = await siteLanguage();
  const [texts, { name }, page] = [await contentTexts(language), await shell(language), await pageNumber(searchParams)];
  return pageMetadata({ path: pathOf(page), language, languages: LANGUAGE_CODES, title: texts.neTitle, description: texts.neText, siteName: name });
}

export default async function NewsPage({ searchParams }: Props) {
  const language = await siteLanguage();
  const page = await pageNumber(searchParams);
  const [texts, { items, pages }] = [await contentTexts(language), await newsList(language, page)];
  if (page > 1 && !items.length) notFound();
  const beside = page === 1 && (await clubNews()).length > 0;
  return (
    <main id="content" className="row-start-3 px-side py-[clamp(28px,5vw,60px)]">
      <div className="mx-auto grid max-w-290 gap-8">
        <div className="grid gap-3">
          <h1>{texts.neTitle}</h1>
          <p className="max-w-[60ch] text-lg">{texts.neText}</p>
        </div>
        <div className={`grid items-start gap-x-7 gap-y-10 ${beside ? 'lg:grid-cols-[minmax(0,1fr)_340px]' : ''}`}>
          {items.length === 0 ? <p className="text-lg">{texts.neEmpty}</p> : (
            <ul className={`grid gap-x-7 gap-y-9 sm:grid-cols-2 ${beside ? '' : 'lg:grid-cols-3'}`}>
              {items.map((item, i) => (
                <li key={item.id} className="group relative grid grid-cols-1 content-start gap-3">
                  <div className="aspect-4/3 overflow-hidden rounded-xl bg-navy">
                    {item.photo && <SitePhoto photo={{ ...item.photo, alt: '' }} sizes="(min-width: 1080px) 370px, (min-width: 640px) 45vw, 92vw" className="size-full object-cover transition-transform duration-300 group-hover:scale-[1.03] motion-reduce:transition-none" first={i === 0} />}
                  </div>
                  <div className="grid gap-1 wrap-anywhere">
                    <p className="text-sm">{texts[CATEGORY_TEXTS[item.category]]} · <time dateTime={item.date}>{longDate(item.date, language)}</time></p>
                    <h2 className="font-display text-[28px]/[1.08] font-extrabold" lang={item.language === language ? undefined : item.language}>
                      {/* The whole card can be pressed, while a screen reader hears one link with the title. */}
                      <Link href={`/${language}${item.path}`} prefetch={false} className="no-underline after:absolute after:inset-0 group-hover:underline">{item.title}</Link>
                    </h2>
                  </div>
                </li>
              ))}
            </ul>
          )}
          {beside && <ClubNews language={language} />}
        </div>
        {pages > 1 && (
          <nav className="flex gap-6 font-semibold" aria-label={texts.neTitle}>
            {page > 1 && <Link className="inline-flex min-h-11 items-center" href={`/${language}${pathOf(page - 1)}`} prefetch={false}>{texts.neNewer}</Link>}
            {page < pages && <Link className="inline-flex min-h-11 items-center" href={`/${language}${pathOf(page + 1)}`} prefetch={false}>{texts.neOlder}</Link>}
          </nav>
        )}
      </div>
    </main>
  );
}
