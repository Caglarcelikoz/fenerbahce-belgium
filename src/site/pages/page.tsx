import type { Language } from '@/shared/languages/languages';
import type { ContentTexts } from '@/shared/site-settings/content-texts';
import { SitePhoto } from '@/site/news/photo';
import { RichText } from '@/site/news/rich-text';
import type { SitePage } from './read';
import { Story } from './story';

/** Every page has this one layout, so whatever the board writes looks right. */
export function PageContent({ page, texts, language }: { page: SitePage; texts: ContentTexts; language: Language }) {
  const { title, photo, body, photos, documents, story } = page;
  const lang = page.language === language ? undefined : page.language;
  return (
    <>
      <header className={`relative grid overflow-hidden bg-navy text-white ${photo ? 'min-h-[clamp(240px,42svh,380px)]' : ''}`}>
        {photo && <SitePhoto photo={photo} sizes="100vw" className="absolute inset-0 size-full object-cover" first />}
        <div className={`relative grid content-end px-side ${photo ? 'bg-linear-to-t from-navy via-navy/55 via-45% to-transparent pt-24 pb-7' : 'py-[clamp(30px,5vw,56px)]'}`}>
          <h1 className="mx-auto w-full max-w-290 wrap-anywhere hyphens-auto" lang={page.language}>{title}</h1>
        </div>
      </header>
      <div className="mx-auto grid max-w-290 grid-cols-[minmax(0,1fr)] gap-[clamp(36px,5vw,64px)] max-[1240px]:mx-side py-[clamp(28px,4vw,52px)]">
        <div className="grid max-w-[68ch] grid-cols-[minmax(0,1fr)] gap-4.5 text-lg wrap-anywhere" lang={lang}><RichText nodes={body} photos={photos} texts={texts} language={language} /></div>
        {documents.length > 0 && (
          <section className="grid max-w-[68ch] gap-3">
            <h2 className="font-display text-[28px]/[1.1] font-extrabold">{texts.pgDocuments}</h2>
            <ul className="grid gap-2.5">
              {documents.map(({ id, name, link }) => (
                <li key={id}><a href={link} target="_blank" rel="noreferrer" className="flex min-h-14 items-center gap-4 rounded-xl border-2 border-navy/20 px-4 py-2.5 font-semibold no-underline hover:border-navy"><span className="rounded-md bg-yellow px-2 py-1 text-sm" aria-hidden="true">PDF</span>{name}</a></li>
              ))}
            </ul>
          </section>
        )}
        {story.length > 0 && <Story moments={story} title={texts.pgStory} language={language} />}
      </div>
    </>
  );
}
