import { notFound } from 'next/navigation';
import { shell, siteLanguage } from '@/site/content';

export const dynamic = 'force-dynamic'; // do not cache a page for every mistyped address

// Here and not in not-found.tsx: Next.js takes the title from the page that was not found.
export async function generateMetadata() {
  const { texts, name } = await shell(await siteLanguage());
  return { title: `${texts.notFoundTitle} | ${name}` };
}

// Every site address without a page of its own.
export default function UnknownPage() {
  notFound();
}
