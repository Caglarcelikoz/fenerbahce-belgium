import Link from 'next/link';
import { signOut } from './sign-in/actions';

const pages = [['/', 'Başlangıç'], ['/kullanicilar', 'Kullanıcılar']] as const;

export function Top({ current }: { current: (typeof pages)[number][0] }) {
  return (
    <header className="top">
      <div>
        <nav aria-label="Yönetim">
          {pages.map(([href, label]) => <Link key={href} href={href} aria-current={href === current ? 'page' : undefined}>{label}</Link>)}
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- Payload has its own root layout, so this is always a full page load */}
          <a href="/cms">İçerik</a>
        </nav>
        <form action={signOut}><button>Çıkış yap</button></form>
      </div>
    </header>
  );
}
