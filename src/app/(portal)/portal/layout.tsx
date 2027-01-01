import type { Metadata, Viewport } from 'next';
import { inter, interMore } from '@/shared/fonts';
import '@/portal/portal.css';
import '@/portal/nav/nav.css';
import logo from '../../../../public/logo.svg';

export const metadata: Metadata = { title: { default: 'BFBD Yönetim', template: '%s | BFBD Yönetim' }, icons: logo.src, robots: { index: false }, referrer: 'no-referrer' };
export const viewport: Viewport = { themeColor: '#07132F' };

// Without Payload's own screens and scripts, so these pages open fast on a phone.
export default function PortalLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="tr" className={`${inter.variable} ${interMore.variable}`}>
      <body className="min-h-svh bg-back has-[>.side]:bg-white font-sans text-navy">{children}</body>
    </html>
  );
}
