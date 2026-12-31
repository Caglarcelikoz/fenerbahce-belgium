import type { Metadata } from 'next';
import config from '@payload-config';
import { notFound } from 'next/navigation';
import { getPayload } from 'payload';
import { cache } from 'react';
import { Copy } from '@/shared/copy';
import { dateText } from '@/shared/members/labels';
import type { Language } from '@/shared/languages/languages';
import { fill } from '@/shared/messages/messages';
import { transferQr } from '@/shared/payments/bank-qr';
import { ibanText } from '@/shared/payments/iban';
import { euro } from '@/shared/payments/labels';
import { memberOfPayCode } from '@/shared/payments/pay-link';
import { type ToPay, toPay } from '@/shared/payments/to-pay';
import type { Texts } from '@/shared/site-settings/texts';
import { shell, siteLanguage } from '@/site/content';

export const dynamic = 'force-dynamic'; // someone's own page, never kept

const find = cache(async (code: string) => {
  const member = memberOfPayCode(decodeURIComponent(code));
  return (member && (await toPay(await getPayload({ config }), member))) || notFound();
});

type Props = { params: Promise<{ code: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { texts, name } = await shell(await siteLanguage());
  await find((await params).code);
  // The address is a secret: search engines and other sites must not learn it.
  return { title: `${texts.payTitle} | ${name}`, robots: { index: false, follow: false }, referrer: 'no-referrer' };
}

const LOCALES = { tr: 'tr-TR', nl: 'nl-BE', fr: 'fr-BE', en: 'en-GB' } as const;
const money = (amount: number, language: Language) =>
  language === 'tr' ? euro(amount) : new Intl.NumberFormat(LOCALES[language], { style: 'currency', currency: 'EUR', minimumFractionDigits: Number.isInteger(amount) ? 0 : 2 }).format(amount);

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

function Pay({ due: { transfer, received, validUntil, lapsed }, texts, language }: { due: Extract<ToPay, { state: 'pay' }>; texts: Texts; language: Language }) {
  const { size, path } = transferQr(transfer);
  const warning = validUntil ? fill(lapsed ? texts.payWarnEnded : texts.payWarnEnds, { tarih: dateText(validUntil) }) : texts.payWarnFirst;
  const rows: [label: string, shown: string, copied: string, hint?: string][] = [
    [texts.payAmount, money(transfer.amount, language), String(transfer.amount.toFixed(Number.isInteger(transfer.amount) ? 0 : 2)).replace('.', ',')],
    [texts.payHolder, transfer.name, transfer.name],
    [texts.payAccount, ibanText(transfer.iban), transfer.iban],
    [texts.payReference, transfer.reference, transfer.reference, texts.payReferenceHint],
  ];
  return (
    <>
      <h1 className="text-[clamp(38px,6vw,68px)]">{texts.payTitle}</h1>
      <p role="note" className="flex gap-3.5 rounded-xl bg-yellow px-5 py-4 text-lg font-semibold">
        <svg viewBox="0 0 24 24" width="28" height="28" className="mt-0.5 flex-none" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3 2 20.5h20zM12 10v4.5M12 17.6v.1" /></svg>
        <span className="min-w-0">{warning}</span>
      </p>
      {received > 0 && <p className="text-lg">{fill(texts.payReceived, { tutar: money(received, language) })}</p>}
      <div className="grid items-start gap-x-10 gap-y-7 md:grid-cols-[minmax(0,1fr)_300px]">
        <div className="grid gap-3">
          <p className="md:hidden">{texts.payOnPhone}</p>
          <dl className="border-t-2 border-navy">
            {rows.map(([label, shown, copied, hint], i) => (
              <div key={label} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 border-b border-navy/20 py-3">
                <div className="min-w-0">
                  <dt className="text-sm">{label}</dt>
                  <dd className={`font-semibold tabular-nums select-all wrap-anywhere ${i ? 'text-lg' : 'font-display text-[44px]/none font-extrabold'}`}>{shown}</dd>
                </div>
                <Copy text={copied} label={texts.payCopy} done={texts.payCopied} about={label} className="min-h-11 min-w-24 cursor-pointer rounded-lg border-2 border-navy px-3 text-sm font-semibold hover:bg-navy hover:text-white" />
                {hint && <dd className="col-span-2 pt-1 text-sm">{hint}</dd>}
              </div>
            ))}
          </dl>
        </div>
        <figure className="grid justify-items-center gap-2 rounded-xl border-2 border-navy p-4">
          <svg viewBox={`0 0 ${size} ${size}`} className="w-full max-w-66 bg-white" shapeRendering="crispEdges" role="img" aria-label={texts.payCode}><path d={path} fill="#000" /></svg>
          <figcaption className="text-center text-sm">{texts.payScan}</figcaption>
        </figure>
      </div>
      <div className="grid max-w-[65ch] gap-2">
        <p>{texts.payWait}</p>
        <p>{texts.payCash}</p>
      </div>
    </>
  );
}
