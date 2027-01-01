import type { Language } from '@/shared/languages/languages';
import { contentTexts, shell } from '@/site/content';
import { SitePhoto } from '@/site/news/photo';
import { type Sponsor, sponsorsAndBenefits } from './read';
import { Strip } from './strip';

const SHOWN_AT_ONCE = 10;
const other = (words: { language: Language }, language: Language) => (words.language === language ? undefined : words.language);

/** The logo, or the name when there is none (D8). */
export const Logo = ({ sponsor: { name, logo }, className, sizes }: { sponsor: Sponsor; className: string; sizes: string }) =>
  logo ? <SitePhoto photo={{ ...logo, alt: name }} sizes={sizes} className={`object-contain ${className}`} /> : <span className="text-center font-display text-[28px]/none font-extrabold text-balance wrap-anywhere">{name}</span>;

/** Supporters behind the board: heads and shoulders in our colours, drawn once and repeated. */
const Crowd = () => (
  <svg className="block h-28 w-full sm:h-40" aria-hidden>
    <defs>
      <pattern id="crowd" width="240" height="56" patternUnits="userSpaceOnUse">
        {[-1, 0, 1].flatMap((row) => /* the first row is the last one of the tile above */ Array.from({ length: 7 }, (_, i) => {
          const [x, y, yellow] = [i * 40 - (row ? 20 : 0), row * 28, (i % 6 + Math.abs(row) * 2) % 3 === 0];
          return <g key={`${row}-${i}`} className={yellow ? 'fill-yellow' : 'fill-[#1B3A7A]'}><circle cx={x + 20} cy={y + 11} r="8" className="fill-[#E2B48C]" /><path d={`M${x + 4} ${y + 36}q0-15 16-15t16 15z`} /></g>;
        }))}
      </pattern>
    </defs>
    <rect width="100%" height="100%" className="fill-navy" /><rect width="100%" height="100%" fill="url(#crowd)" />
  </svg>
);

/** The sponsors along the pitch: a moving board, and below it everyone once, as links. Nothing without a sponsor. */
export async function Sponsors({ language }: { language: Language }) {
  const [{ sponsors }, texts, { email }] = await Promise.all([sponsorsAndBenefits(language), contentTexts(language), shell(language)]);
  if (!sponsors.length) return null;
  // Enough to fill a wide screen, then the same again so the movement has no end.
  const half = Array.from({ length: Math.ceil(SHOWN_AT_ONCE / sponsors.length) }, () => sponsors).flat();
  return (
    <section aria-labelledby="sponsors" className="overflow-hidden">
      <Crowd />
      <Strip seconds={half.length * 5} stop={texts.spPause} play={texts.spPlay}>
        {[...half, ...half].map((sponsor, i) => (
          <span key={i} className={`mr-1.25 grid h-23 min-w-44 flex-none place-items-center px-8 text-navy ${sponsor.logo ? 'bg-white' : (i % half.length) % 2 ? 'bg-yellow' : 'bg-navy text-yellow'}`}><Logo sponsor={sponsor} className="h-15.5 w-auto max-w-44" sizes="176px" /></span>
        ))}
      </Strip>
      <div className="grid gap-7 bg-[repeating-linear-gradient(90deg,#1F6E38_0_9vw,#247A40_9vw_18vw)] px-side py-9 text-white [--focus:var(--yellow)]">
        <div className="mx-auto flex w-full max-w-290 flex-wrap items-center justify-between gap-4">
          <h2 id="sponsors" className="font-display text-[clamp(32px,4.4vw,52px)]/none font-extrabold text-balance">{texts.spTitle}</h2>
          {email && <a className="button bg-yellow text-navy hover:underline" href={`mailto:${email}`}>{texts.spJoin}</a>}
        </div>
        <ul className="mx-auto grid w-full max-w-290 grid-cols-2 gap-x-3 gap-y-5 sm:grid-cols-3 lg:grid-cols-6">
          {sponsors.map((sponsor) => {
            const tile = 'grid h-24 place-items-center rounded-lg bg-white p-3 text-navy no-underline';
            const logo = <Logo sponsor={sponsor} className="h-16 w-full" sizes="180px" />;
            return (
              <li key={sponsor.id} className="grid content-start gap-2 text-sm wrap-anywhere">
                {sponsor.link ? <a className={`${tile} hover:outline-3 hover:outline-yellow`} href={sponsor.link} target="_blank" rel="noopener sponsored">{logo}</a> : <div className={tile}>{logo}</div>}
                <div>
                  <p className="font-semibold">{sponsor.name}</p>
                  <p><span lang={other(sponsor.sector, language)}>{sponsor.sector.text}</span>{sponsor.city && ` · ${sponsor.city}`}</p>
                  {sponsor.text.text && <p className="pt-1" lang={other(sponsor.text, language)}>{sponsor.text.text}</p>}
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
