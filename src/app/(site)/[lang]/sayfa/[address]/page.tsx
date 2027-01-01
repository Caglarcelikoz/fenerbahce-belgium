import type { Metadata } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';
import { contentTexts, shell, siteLanguage } from '@/site/content';
import { pageMetadata } from '@/site/metadata';
import { Notice } from '@/site/notice';
import { PageContent } from '@/site/pages/page';
import { pageOn } from '@/site/pages/read';

type Props = { params: Promise<{ address: string }> };

export const dynamic = 'force-dynamic'; // what it shows is kept in `pageOn`; the page itself must see a change at once

async function find({ params }: Props) {
  const [language, { address }] = [await siteLanguage(), await params];
  const page = (/^[a-z0-9-]{1,80}$/.test(address) && (await pageOn(language, address))) || notFound();
  return { language, address, page };
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { language, page } = await find(props);
  const { photo } = page;
  return pageMetadata({
    path: page.path, language, languages: page.languages, title: page.title, description: page.description, siteName: (await shell(language)).name,
    image: photo ? { url: photo.src, width: Math.min(photo.width, 960), height: Math.round(photo.height * Math.min(1, 960 / photo.width)), alt: photo.alt } : undefined,
  });
}

export default async function BoardPage(props: Props) {
  const { language, address, page } = await find(props);
  if (`/sayfa/${address}` !== page.path) permanentRedirect(`/${language}${page.path}`);
  const [texts, { texts: fixed }] = [await contentTexts(language), await shell(language)];
  return (
    <main id="content" className="row-start-3">
      {page.language !== language && <Notice>{fixed.notTranslated}</Notice>}
      <PageContent page={page} texts={texts} language={language} />
    </main>
  );
}
