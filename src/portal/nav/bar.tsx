import Image from 'next/image';
import { signOut } from '@/portal/sign-in/actions';
import { ROLES } from '@/shared/roles/roles';
import logo from '../../../public/logo.svg';
import { Sections } from './menu';
import { readMenu } from './read';

/** The same bar on the pages of the portal and above the CMS. */
export async function Bar({ current }: { current?: string }) {
  const { user, sections } = await readMenu();
  return (
    <header className="bar">
      <Image src={logo} width={40} height={40} alt="BFBD" />
      <Sections sections={sections} current={current} />
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- also shown in the CMS, which has its own root layout */}
      <a className="bar-me" href="/hesabim" aria-current={current === '/hesabim' ? 'page' : undefined}>Hesabım<small>{ROLES[user.role]}</small></a>
      <form action={signOut}><button>Çıkış yap</button></form>
    </header>
  );
}
