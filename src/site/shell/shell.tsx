import Image from 'next/image';
import Link from 'next/link';
import type { Language } from '@/shared/languages/languages';
import { address, type shell } from '@/site/content';
import logo from '../../../public/logo.svg';
import { MobileMenu } from './mobile-menu';
import { Switcher } from './switcher';

type Shell = Awaited<ReturnType<typeof shell>>;
type Item = Shell['header'][number];

/** A text that is missing in this language is marked as Turkish, so a screen reader says it right. */
const other = (item: { language: Language }, language: Language) => (item.language === language ? undefined : item.language);

const FOOTER_LINK = 'inline-flex min-h-11 items-center';
const HEADER_LINK = `${FOOTER_LINK} no-underline hover:underline`;
const BAR = 'row-start-1 bg-yellow px-side py-2.5 text-center font-semibold text-navy';

const Items = ({ items, language, className }: { items: Item[]; language: Language; className: string }) =>
  items.map((item) => <Link key={item.id} className={className} href={item.link} prefetch={false} lang={other(item, language)}>{item.text}</Link>);

export function Header({ shell: { texts, bar, header, name }, language }: { shell: Shell; language: Language }) {
  return (
    <>
      <a className="absolute top-0 left-0 z-9 -translate-y-[110%] bg-white px-4.5 py-3 focus:translate-y-0" href="#content">{texts.skip}</a>
      {bar && (bar.link ? <Link className={`${BAR} no-underline hover:underline`} href={bar.link} prefetch={false} lang={other(bar, language)}>{bar.text}</Link> : <p className={BAR} lang={other(bar, language)}>{bar.text}</p>)}
      <header className="relative row-start-2 flex items-center gap-2 bg-navy px-side py-2.75 text-white [--focus:var(--yellow)] sm:gap-5">
        <Link className="flex items-center gap-2.75 font-display text-[22px]/none font-extrabold uppercase no-underline hover:underline" href={`/${language}`}>
          <Image src={logo} width={50} height={50} className="size-11 flex-none sm:size-12.5" alt="" loading="eager" />
          <b className="max-sm:hidden">{name}</b>
        </Link>
        <nav className="ml-auto flex flex-wrap justify-end gap-x-5 font-medium max-lg:hidden" aria-label={texts.menu}><Items items={header} language={language} className={HEADER_LINK} /></nav>
        <Switcher language={language} label={texts.languages} />
        <Link className={`${HEADER_LINK} text-sm whitespace-nowrap max-lg:hidden`} href={address('/giris', language)} prefetch={false}>{texts.signIn}</Link>
        <Link className="button bg-yellow text-navy hover:underline max-sm:min-h-11 max-sm:px-3 max-sm:py-1 max-sm:text-center max-sm:text-sm/[1.15] sm:whitespace-nowrap" href={address('/uye-ol', language)} prefetch={false}>{texts.join}</Link>
        <MobileMenu label={texts.menu}>
          <Items items={header} language={language} className={HEADER_LINK} />
          <Link className={HEADER_LINK} href={address('/giris', language)} prefetch={false}>{texts.signIn}</Link>
        </MobileMenu>
      </header>
    </>
  );
}

export function Footer({ shell: { legalName, details, email, socials, footer }, language }: { shell: Shell; language: Language }) {
  return (
    <footer className="row-start-4 flex flex-wrap items-center gap-x-8.5 gap-y-5 border-t-8 border-yellow bg-navy px-side py-7.5 text-sm text-soft [--focus:var(--yellow)]">
      <Image src={logo} width={80} height={80} alt="" />
      <address className="flex-[1_1_260px] wrap-anywhere not-italic">
        {legalName}<br />
        {details.length > 0 && <>{details.join(' · ')}<br /></>}
        {email && <a href={`mailto:${email}`}>{email}</a>}
      </address>
      <div className="flex flex-wrap gap-x-5">
        <Items items={footer} language={language} className={FOOTER_LINK} />
        {socials.map(({ id, label, url }) => <a key={id} className={FOOTER_LINK} href={url} rel="me">{label}</a>)}
      </div>
    </footer>
  );
}
