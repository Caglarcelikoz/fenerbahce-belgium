import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import { env } from '@/shared/env';
import { LANGUAGE_CODES } from '@/shared/languages/languages';
import { shell, siteLanguage } from '@/site/content';
import { Footer, Header } from '@/site/shell/shell';
import '@/site/site.css';

const barlow = localFont({ src: '../../../fonts/barlow-condensed-800.woff2', weight: '800', variable: '--font-barlow' });
const inter = localFont({ src: '../../../fonts/inter.woff2', weight: '100 900', variable: '--font-inter' });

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
    <html lang={language} className={`${barlow.variable} ${inter.variable}`} style={colours}>
      <body className="grid min-h-svh grid-cols-1 grid-rows-[auto_auto_1fr_auto] bg-white font-sans leading-[1.55] text-navy">
        <Header shell={content} language={language} />
        {children}
        <Footer shell={content} language={language} />
      </body>
    </html>
  );
}
