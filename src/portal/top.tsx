import Link from 'next/link';
import { requireBoardUser, savedLevels } from './session';
import { type Area, AREA_NAMES, levelOf } from '@/shared/roles/roles';
import { signOut } from './sign-in/actions';

const SYSTEM = [['/sistem/kullanicilar', 'Kullanıcılar'], ['/sistem/roller', 'Roller'], ['/sistem/kayitlar', 'Kayıtlar']] as const;
const FEES = [['/aidat', 'Ödemeler'], ['/aidat/bekleyenler', 'Ödeme bekleyenler']] as const;
const BAR = 'mx-auto flex max-w-250 flex-wrap items-center gap-x-5 gap-y-1 px-4';
const NAV = 'flex flex-1 flex-wrap gap-x-4.5';
const LINK = 'inline-flex min-h-11 items-center font-semibold no-underline aria-[current=page]:shadow-[inset_0_-4px_var(--color-yellow)]';
type Page = '/' | '/basvurular' | '/uyeler' | '/mesajlar' | '/hesabim' | (typeof SYSTEM)[number][0] | (typeof FEES)[number][0];

/** Shows only what this person can open. The pages check again for themselves. */
export async function Top({ current }: { current: Page }) {
  const [user, levels] = [await requireBoardUser(), await savedLevels()];
  const sees = (area: Area) => levelOf(user, area, levels) !== 'none';
  const [system, fees] = [current.startsWith('/sistem'), current.startsWith('/aidat')];
  // The second list of links needs the names of the members.
  const [below, name] = system ? [SYSTEM, 'Sistem'] : fees && sees('members') ? [FEES, 'Aidat'] : [];
  const here = (yes: boolean) => (yes ? 'page' : undefined);
  return (
    <header className="bg-navy text-white">
      <div className={`${BAR} py-2.5`}>
        <nav className={NAV} aria-label="Yönetim">
          <Link className={LINK} href="/" aria-current={here(current === '/')}>Yönetim</Link>
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- Payload has its own root layout, so this is always a full page load */}
          {AREA_NAMES.some(sees) && <a className={LINK} href="/cms">İçerik</a>}
          {sees('members') && <Link className={LINK} href="/basvurular" aria-current={here(current === '/basvurular')}>Başvurular</Link>}
          {sees('members') && <Link className={LINK} href="/uyeler" aria-current={here(current === '/uyeler')}>Üyeler</Link>}
          {sees('payments') && <Link className={LINK} href="/aidat" aria-current={here(fees)}>Aidat</Link>}
          {sees('members') && <Link className={LINK} href="/mesajlar" aria-current={here(current === '/mesajlar')}>Mesajlar</Link>}
          {sees('system') && <Link className={LINK} href={SYSTEM[0][0]} aria-current={here(system)}>Sistem</Link>}
          <Link className={LINK} href="/hesabim" aria-current={here(current === '/hesabim')}>Hesabım</Link>
        </nav>
        <form action={signOut}><button className="min-h-11 bg-transparent inset-ring-[1.5px] inset-ring-[#8D9AB9]">Çıkış yap</button></form>
      </div>
      {below && (
        <div className={`${BAR} border-t border-[#2A3759]`}>
          <nav className={NAV} aria-label={name}>
            {below.map(([href, label]) => <Link key={href} className={LINK} href={href} aria-current={here(href === current)}>{label}</Link>)}
          </nav>
        </div>
      )}
    </header>
  );
}
