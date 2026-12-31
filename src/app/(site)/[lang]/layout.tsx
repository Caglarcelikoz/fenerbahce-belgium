import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import { env } from '@/shared/env';
import { inter, interMore } from '@/shared/fonts';
import { LANGUAGE_CODES } from '@/shared/languages/languages';
import { shell, siteLanguage } from '@/site/content';
import { Footer, Header } from '@/site/shell/shell';
import '@/site/site.css';

const barlow = localFont({ src: '../../../fonts/barlow-condensed-800.woff2', weight: '800', variable: '--font-barlow' });
// Headings are large, so their ğ, ş and İ may not come in late: this small file is fetched at once.
const barlowMore = localFont({
  src: '../../../fonts/barlow-condensed-800-ext.woff2', weight: '800', variable: '--font-barlow-more', adjustFontFallback: false,
  declarations: [{ prop: 'unicode-range', value: 'U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C0, U+2113, U+2C60-2C7F, U+A720-A7FF' }],
});

export const generateStaticParams = () => LANGUAGE_CODES.map((lang) => ({ lang }));

export async function generateMetadata(): Promise<Metadata> {
  return { metadataBase: new URL(env.siteUrl), title: (await shell(await siteLanguage())).name };
}

export async function generateViewport(): Promise<Viewport> {
  return { themeColor: (await shell(await siteLanguage())).colours.navy };
}

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const language = await siteLanguage();
  const content = await shell(language);
  const colours = { '--navy': content.colours.navy, '--yellow': content.colours.yellow } as React.CSSProperties;
  return (
    <html lang={language} className={`${barlow.variable} ${barlowMore.variable} ${inter.variable} ${interMore.variable}`} style={colours}>
      <body className="grid min-h-svh grid-cols-1 grid-rows-[auto_auto_1fr_auto] bg-white font-sans leading-[1.55] text-navy">
        <Header shell={content} language={language} />
        {children}
        <Footer shell={content} language={language} />
      </body>
    </html>
  );
}
