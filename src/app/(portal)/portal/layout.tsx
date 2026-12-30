import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import '@/portal/portal.css';
import logo from '../../../../public/logo.svg';

const inter = localFont({ src: '../../../fonts/inter.woff2', weight: '100 900', variable: '--font-inter' });

export const metadata: Metadata = { title: { default: 'BFBD Yönetim', template: '%s | BFBD Yönetim' }, icons: logo.src, robots: { index: false }, referrer: 'no-referrer' };
export const viewport: Viewport = { themeColor: '#07132F' };

// Without Payload's own screens and scripts, so these pages open fast on a phone.
export default function PortalLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="tr" className={inter.variable}>
      <body className="min-h-svh bg-back font-sans text-navy">{children}</body>
    </html>
  );
}
