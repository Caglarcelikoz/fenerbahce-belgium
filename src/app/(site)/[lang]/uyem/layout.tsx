import { shell, siteLanguage } from '@/site/content';
import { signOut } from '@/site/member/actions';
import { Send } from '@/site/member/form';
import { MemberMenu } from '@/site/member/menu';

export const dynamic = 'force-dynamic'; // someone's own pages, never kept

export default async function MemberLayout({ children }: { children: React.ReactNode }) {
  const language = await siteLanguage();
  const { texts } = await shell(language);
  return (
    <main id="content" className="row-start-3 px-side py-[clamp(20px,4vw,44px)]">
      <div className="mx-auto grid max-w-240 gap-7">
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-b-2 border-navy pb-3">
          <MemberMenu label={texts.meMenu} items={[[`/${language}/uyem`, texts.meOverview], [`/${language}/uyem/bilgi`, texts.meAccount]]} />
          <form action={signOut}><input type="hidden" name="lang" value={language} /><Send quiet wait={texts.inWait}>{texts.meOut}</Send></form>
        </div>
        {children}
      </div>
    </main>
  );
}
