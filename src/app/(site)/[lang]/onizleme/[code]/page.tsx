import { notFound } from 'next/navigation';
import { LANGUAGES_IN_TURKISH } from '@/shared/languages/languages';
import { previewOf } from '@/shared/preview';
import { contentTexts, siteLanguage } from '@/site/content';
import { NewsArticle } from '@/site/news/article';
import { newsPreview } from '@/site/news/read';
import { Notice } from '@/site/notice';
import { PageContent } from '@/site/pages/page';
import { pagePreview } from '@/site/pages/read';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Önizleme', robots: { index: false, follow: false }, referrer: 'no-referrer' as const };

/** For the editor, so it speaks Turkish. Shows what was saved last, published or not. */
export default async function PreviewPage({ params }: { params: Promise<{ code: string }> }) {
  const [language, { code }] = [await siteLanguage(), await params];
  const { kind, id } = previewOf(code) ?? notFound();
  const [article, page] = kind === 'news' ? [await newsPreview(language, id), null] : [null, await pagePreview(language, id)];
  const shown = article ?? page ?? notFound();
  const texts = await contentTexts(language);
  return (
    <main id="content" className="row-start-3">
      <Notice><b>Önizleme, {LANGUAGES_IN_TURKISH[language]}.</b> {shown.languages.includes(language) ? 'Bu dil yayında.' : 'Bu dil taslak; ziyaretçiler görmez.'} {shown.language !== language && 'Çevirisi yok, bu yüzden Türkçe metin görünüyor.'}</Notice>
      {article && <NewsArticle article={article} texts={texts} language={language} link="" />}
      {page && <PageContent page={page} texts={texts} language={language} />}
    </main>
  );
}
