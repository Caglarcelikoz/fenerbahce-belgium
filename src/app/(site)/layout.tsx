import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import './globals.css';

const barlow = localFont({ src: '../../fonts/barlow-condensed-800.woff2', weight: '800', variable: '--font-barlow' });
const inter = localFont({ src: '../../fonts/inter.woff2', weight: '100 900', variable: '--font-inter' });

const name = 'Belçika Fenerbahçeliler Derneği';
const text = '2007’den beri birlikteyiz. 20. yılımızda yeni sitemiz burada açılıyor.';

export const metadata: Metadata = {
  metadataBase: new URL('https://fenerbahcebelgium.be'),
  title: `${name} | Yakında buradayız`,
  description: `${name}: ${text}`,
  alternates: { canonical: '/' },
  openGraph: { type: 'website', locale: 'tr_TR', url: '/', siteName: name, title: 'Yakında buradayız', description: text },
  twitter: { card: 'summary_large_image' },
};

export const viewport: Viewport = { themeColor: '#FFD400' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="tr" className={`${barlow.variable} ${inter.variable}`}>
      <body>{children}</body>
    </html>
  );
}
