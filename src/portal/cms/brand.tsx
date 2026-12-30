import Image from 'next/image';
import logo from '../../../public/logo.svg';

export const Icon = () => <Image src={logo} width={26} height={26} alt="BFBD" />;

export const BackToPortal = () => (
  // eslint-disable-next-line @next/next/no-html-link-for-pages -- the portal has its own root layout, so this is always a full page load
  <a href="/" style={{ display: 'flex', alignItems: 'center', minHeight: 44, fontWeight: 600 }}>← Yönetim</a>
);
