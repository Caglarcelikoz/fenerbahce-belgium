import { Copy } from '@/shared/copy';
import type { Language } from '@/shared/languages/languages';
import { type Transfer, transferQr } from '@/shared/payments/bank-qr';
import { ibanText } from '@/shared/payments/iban';
import { money } from '@/shared/payments/money';
import type { Texts } from '@/shared/site-settings/texts';

/** How to pay something by bank: each part with a button to copy it, and the code a banking app reads. `buys` says what the amount is for. */
export function TransferDetails({ transfer, buys, texts, language }: { transfer: Transfer; buys: string; texts: Texts; language: Language }) {
  const { size, path } = transferQr(transfer);
  const rows: [label: string, shown: string, copied: string, hint?: string][] = [
    [texts.payAmount, money(transfer.amount, language), String(transfer.amount.toFixed(Number.isInteger(transfer.amount) ? 0 : 2)).replace('.', ','), buys],
    [texts.payHolder, transfer.name, transfer.name],
    [texts.payAccount, ibanText(transfer.iban), transfer.iban],
    [texts.payReference, transfer.reference, transfer.reference, texts.payReferenceHint],
  ];
  return (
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
  );
}
