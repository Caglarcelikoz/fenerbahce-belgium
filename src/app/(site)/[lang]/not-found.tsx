import Link from 'next/link';
import { shell, siteLanguage } from '@/site/content';

export default async function NotFound() {
  const language = await siteLanguage();
  const { texts } = await shell(language);
  return (
    <main id="content" className="missing">
      <h1>{texts.notFoundTitle}</h1>
      <p>{texts.notFoundText}</p>
      <Link className="button" href={`/${language}`}>{texts.home}</Link>
    </main>
  );
}
