import type { Language } from '@/shared/languages/languages';
import { SitePhoto } from '@/site/news/photo';
import type { Moment } from './read';

/** Design C: the years run down the middle as on a scarf, with the photo and the words on alternating sides. */
export const Story = ({ moments, title, language }: { moments: Moment[]; title: string; language: Language }) => (
  <section className="grid gap-7">
    <h2 className="font-display text-[clamp(32px,4vw,46px)]/none font-extrabold">{title}</h2>
    <ol className="grid gap-y-10 md:gap-y-7">
      {moments.map(({ id, year, title, text, language: own, photo }) => (
        <li key={id} className="group grid items-center md:grid-cols-[minmax(0,1fr)_140px_minmax(0,1fr)]">
          <div className="h-52.5 overflow-hidden rounded-xl bg-[repeating-linear-gradient(90deg,var(--color-navy)_0_44px,var(--color-yellow)_44px_88px)] max-md:rounded-b-none md:h-58 md:group-even:order-3">
            {photo && <SitePhoto photo={photo} sizes="(min-width: 768px) 510px, 92vw" className="size-full object-cover" />}
          </div>
          <p className={`bg-yellow py-3.5 font-display font-extrabold max-md:px-4 md:text-center md:group-even:order-2 ${year.length > 5 ? 'text-[30px]/none' : 'text-[48px]/none'}`}>{year}</p>
          <div className="grid gap-1.5 wrap-anywhere max-md:pt-3 md:px-6.5 md:group-even:order-1 md:group-even:text-right" lang={own === language ? undefined : own}>
            <h3 className="font-display text-[32px]/[1.05] font-extrabold">{title}</h3>
            <p className="whitespace-pre-line">{text}</p>
          </div>
        </li>
      ))}
    </ol>
  </section>
);
