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

const Items = ({ items, language }: { items: Item[]; language: Language }) =>
  items.map((item) => <Link key={item.id} href={item.link} prefetch={false} lang={other(item, language)}>{item.text}</Link>);

export function Header({ shell: { texts, bar, header, name }, language }: { shell: Shell; language: Language }) {
  return (
    <>
      <a className="skip" href="#content">{texts.skip}</a>
      {bar && (bar.link ? <Link className="bar" href={bar.link} prefetch={false} lang={other(bar, language)}>{bar.text}</Link> : <p className="bar" lang={other(bar, language)}>{bar.text}</p>)}
      <header className="header">
        <Link className="brand" href={`/${language}`}>
          <Image src={logo} width={50} height={50} alt="" loading="eager" />
          <b>{name}</b>
        </Link>
        <nav className="menu" aria-label={texts.menu}><Items items={header} language={language} /></nav>
        <Switcher language={language} label={texts.languages} />
        <Link className="sign-in" href={address('/giris', language)} prefetch={false}>{texts.signIn}</Link>
        <Link className="button join" href={address('/uye-ol', language)} prefetch={false}>{texts.join}</Link>
        <MobileMenu label={texts.menu}>
          <Items items={header} language={language} />
          <Link href={address('/giris', language)} prefetch={false}>{texts.signIn}</Link>
        </MobileMenu>
      </header>
    </>
  );
}

export function Footer({ shell: { legalName, details, email, socials, footer }, language }: { shell: Shell; language: Language }) {
  return (
    <footer className="footer">
      <Image src={logo} width={80} height={80} alt="" />
      <address>
        {legalName}<br />
        {details.length > 0 && <>{details.join(' · ')}<br /></>}
        {email && <a href={`mailto:${email}`}>{email}</a>}
      </address>
      <div className="links">
        <Items items={footer} language={language} />
        {socials.map(({ id, label, url }) => <a key={id} href={url} rel="me">{label}</a>)}
      </div>
    </footer>
  );
}
