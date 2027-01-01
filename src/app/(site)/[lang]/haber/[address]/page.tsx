import type { Metadata } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';
import { env } from '@/shared/env';
import { newsIdOf } from '@/shared/news/news';
import { contentTexts, shell, siteLanguage } from '@/site/content';
import { pageMetadata } from '@/site/metadata';
import { NewsArticle } from '@/site/news/article';
import { newsArticle } from '@/site/news/read';
import { Notice } from '@/site/notice';

type Props = { params: Promise<{ address: string }> };

export const dynamic = 'force-dynamic'; // what it shows is kept in `newsArticle`; the page itself must see a new publication at once

async function find({ params }: Props) {
  const [language, { address }] = [await siteLanguage(), await params];
  const id = newsIdOf(address);
  const article = (id && (await newsArticle(language, id))) || notFound();
  return { language, address, article };
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { language, article } = await find(props);
  const { photo } = article;
  return pageMetadata({
    path: article.path, language, languages: article.languages, title: article.title, description: article.description, siteName: (await shell(language)).name,
    image: photo ? { url: photo.src, width: Math.min(photo.width, 960), height: Math.round(photo.height * Math.min(1, 960 / photo.width)), alt: photo.alt } : undefined,
  });
}

export default async function ArticlePage(props: Props) {
  const { language, address, article } = await find(props);
  if (`/haber/${address}` !== article.path) permanentRedirect(`/${language}${article.path}`);
  const [texts, { texts: fixed }] = [await contentTexts(language), await shell(language)];
  return (
    <main id="content" className="row-start-3">
      {article.language !== language && <Notice>{fixed.notTranslated}</Notice>}
      <NewsArticle article={article} texts={texts} language={language} link={new URL(`/${language}${article.path}`, env.siteUrl).href} />
    </main>
  );
}
