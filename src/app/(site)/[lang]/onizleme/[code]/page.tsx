import { notFound } from 'next/navigation';
import { LANGUAGES_IN_TURKISH } from '@/shared/languages/languages';
import { newsOfPreview } from '@/shared/news/preview';
import { contentTexts, siteLanguage } from '@/site/content';
import { NewsArticle } from '@/site/news/article';
import { newsPreview } from '@/site/news/read';
import { Notice } from '@/site/notice';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Önizleme', robots: { index: false, follow: false }, referrer: 'no-referrer' as const };

/** For the editor, so it speaks Turkish. Shows what was saved last, published or not. */
export default async function PreviewPage({ params }: { params: Promise<{ code: string }> }) {
  const [language, { code }] = [await siteLanguage(), await params];
  const id = newsOfPreview(code);
  const article = (id && (await newsPreview(language, id))) || notFound();
  return (
    <main id="content" className="row-start-3">
      <Notice><b>Önizleme, {LANGUAGES_IN_TURKISH[language]}.</b> {article.languages.includes(language) ? 'Bu dil yayında.' : 'Bu dil taslak; ziyaretçiler görmez.'} {article.language !== language && 'Çevirisi yok, bu yüzden Türkçe metin görünüyor.'}</Notice>
      <NewsArticle article={article} texts={await contentTexts(language)} language={language} link="" />
    </main>
  );
}
