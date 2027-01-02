import type { Metadata } from 'next';
import config from '@payload-config';
import { notFound } from 'next/navigation';
import { getPayload } from 'payload';
import { cache } from 'react';
import { dateText } from '@/shared/members/labels';
import type { Language } from '@/shared/languages/languages';
import { fill } from '@/shared/messages/messages';
import { money } from '@/shared/payments/money';
import { memberOfPayCode } from '@/shared/payments/pay-link';
import { type ToPay, toPay } from '@/shared/payments/to-pay';
import type { Texts } from '@/shared/site-settings/texts';
import { shell, siteLanguage } from '@/site/content';
import { currentMember } from '@/site/member/session';
import { payWarning } from '@/site/member/renewal';
import { TransferDetails } from '@/site/payments/transfer';

export const dynamic = 'force-dynamic'; // someone's own page, never kept

const find = cache(async (code: string) => {
  const member = memberOfPayCode(decodeURIComponent(code));
  const due = (member && (await toPay(await getPayload({ config }), member))) || notFound();
  // Someone who pays for a family member does not see what that person paid before (F4).
  const viewer = (await currentMember())?.member;
  return due.state === 'pay' && viewer && viewer !== member ? { ...due, received: 0 } : due;
});

type Props = { params: Promise<{ code: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { texts, name } = await shell(await siteLanguage());
  await find((await params).code);
  // The address is a secret: search engines and other sites must not learn it.
  return { title: `${texts.payTitle} | ${name}`, robots: { index: false, follow: false }, referrer: 'no-referrer' };
}

export default async function PaymentPage({ params }: Props) {
  const language = await siteLanguage();
  const [{ texts }, due] = [await shell(language), await find((await params).code)];
  return (
    <main id="content" className="row-start-3 px-side py-[clamp(28px,5vw,60px)]">
      <div className="mx-auto grid max-w-240 gap-6">
        {due.state === 'pay' ? <Pay due={due} texts={texts} language={language} /> : (
          <>
            <h1 className="text-[clamp(38px,6vw,68px)]">{due.state === 'paid' ? texts.payDone : texts.payTitle}</h1>
            <p className="max-w-[60ch] text-lg">
              {due.state === 'paid' ? fill(texts.payDoneText, { tarih: dateText(due.validUntil) }) : due.state === 'exempt' ? texts.payExempt : texts.payNotReady}
            </p>
          </>
        )}
      </div>
    </main>
  );
}

function Pay({ due: { transfer, received, validUntil, lapsed, period }, texts, language }: { due: Extract<ToPay, { state: 'pay' }>; texts: Texts; language: Language }) {
  const buys = period ? fill(texts.payPeriod, { tarih: `${dateText(period.startsOn)} – ${dateText(period.endsOn)}` }) : validUntil ? texts.payPeriodLate : texts.payPeriodFirst;
  return (
    <>
      <h1 className="text-[clamp(38px,6vw,68px)]">{texts.payTitle}</h1>
      <p role="note" className="flex gap-3.5 rounded-xl bg-yellow px-5 py-4 text-lg font-semibold">
        <svg viewBox="0 0 24 24" width="28" height="28" className="mt-0.5 flex-none" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3 2 20.5h20zM12 10v4.5M12 17.6v.1" /></svg>
        <span className="min-w-0">{payWarning(texts, validUntil, lapsed)}</span>
      </p>
      {received > 0 && <p className="text-lg">{fill(texts.payReceived, { tutar: money(received, language) })}</p>}
      <TransferDetails transfer={transfer} buys={buys} texts={texts} language={language} />
      <div className="grid max-w-[65ch] gap-2">
        <p>{texts.payWait}</p>
        <p>{texts.payCash}</p>
      </div>
    </>
  );
}
