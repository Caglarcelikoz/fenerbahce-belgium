import Link from 'next/link';
import { requireBoardUser, savedLevels } from './session';
import { type Area, AREA_NAMES, levelOf } from '@/shared/roles/roles';
import { signOut } from './sign-in/actions';

const SYSTEM = [['/sistem/kullanicilar', 'Kullanıcılar'], ['/sistem/roller', 'Roller'], ['/sistem/kayitlar', 'Kayıtlar']] as const;
type Page = '/' | '/hesabim' | (typeof SYSTEM)[number][0];

/** Shows only what this person can open. The pages check again for themselves. */
export async function Top({ current }: { current: Page }) {
  const [user, levels] = [await requireBoardUser(), await savedLevels()];
  const sees = (area: Area) => levelOf(user, area, levels) !== 'none';
  const system = current.startsWith('/sistem');
  const here = (yes: boolean) => (yes ? 'page' : undefined);
  return (
    <header className="top">
      <div>
        <nav aria-label="Yönetim">
          <Link href="/" aria-current={here(current === '/')}>Yönetim</Link>
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- Payload has its own root layout, so this is always a full page load */}
          {AREA_NAMES.some(sees) && <a href="/cms">İçerik</a>}
          {sees('system') && <Link href={SYSTEM[0][0]} aria-current={here(system)}>Sistem</Link>}
          <Link href="/hesabim" aria-current={here(current === '/hesabim')}>Hesabım</Link>
        </nav>
        <form action={signOut}><button>Çıkış yap</button></form>
      </div>
      {system && (
        <div className="sub">
          <nav aria-label="Sistem">
            {SYSTEM.map(([href, label]) => <Link key={href} href={href} aria-current={here(href === current)}>{label}</Link>)}
          </nav>
        </div>
      )}
    </header>
  );
}
