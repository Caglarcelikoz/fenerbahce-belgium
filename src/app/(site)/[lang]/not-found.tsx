import Link from 'next/link';
import { shell, siteLanguage } from '@/site/content';

export default async function NotFound() {
  const language = await siteLanguage();
  const { texts } = await shell(language);
  return (
    <main id="content" className="row-start-3 grid content-center justify-items-start gap-4.5 px-side py-15">
      <h1 className="text-[clamp(42px,6vw,76px)]">{texts.notFoundTitle}</h1>
      <p>{texts.notFoundText}</p>
      <Link className="button" href={`/${language}`}>{texts.home}</Link>
    </main>
  );
}
