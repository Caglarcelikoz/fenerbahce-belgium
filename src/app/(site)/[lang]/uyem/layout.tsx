import { eventTexts, memberTexts, shell, siteLanguage } from '@/site/content';
import { signOut } from '@/site/member/actions';
import { Send } from '@/site/member/form';
import { MemberMenu } from '@/site/member/menu';

export const dynamic = 'force-dynamic'; // someone's own pages, never kept

export async function generateMetadata() {
  return { appleWebApp: { capable: true, title: (await shell(await siteLanguage())).name } };
}

export default async function MemberLayout({ children }: { children: React.ReactNode }) {
  const language = await siteLanguage();
  const [{ texts }, card, { evTitle }] = await Promise.all([shell(language), memberTexts(language), eventTexts(language)]);
  const own = `/${language}/uyem`;
  const leave = (className: string) => <form action={signOut} className={className}><input type="hidden" name="lang" value={language} /><Send quiet wait={texts.inWait}>{texts.meOut}</Send></form>;
  return (
    <main id="content" className="row-start-3 px-side py-[clamp(20px,4vw,44px)]">
      {/* With cookies, because the site is behind a password before launch. */}
      <link rel="manifest" href={`${own}/kart/uygulama.webmanifest`} crossOrigin="use-credentials" />
      <div className="mx-auto grid max-w-240 gap-5 sm:gap-7">
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-b-2 border-navy pb-3 max-sm:pb-1">
          <MemberMenu label={texts.meMenu} items={[[own, texts.meOverview], [`${own}/kart`, card.caTitle], [`${own}/etkinlikler`, evTitle], [`${own}/uyelik`, texts.meStatus], [`${own}/aile`, card.faTitle], [`${own}/bilgi`, texts.meAccount]]} />
          {leave('max-sm:hidden')}
        </div>
        {children}
        {/* On a phone at the end, so the QR code fits on the first screen. */}
        {leave('sm:hidden')}
      </div>
    </main>
  );
}
