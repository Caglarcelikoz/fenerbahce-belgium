import Link from 'next/link';
import { addressOf } from '@/portal/address';
import { Badge } from '@/portal/badge';
import { Choice, Search } from '@/portal/filters';
import { search } from '@/portal/members/list';
import { allRows } from '@/portal/members/rows';
import { dueRows, openPart } from '@/portal/payments/list';
import { allPayments, feeYears } from '@/portal/payments/rows';
import { mayI, requireLevel } from '@/portal/session';
import { Top } from '@/portal/top';
import { dateText, FEE_TYPES, memberNumberText } from '@/shared/members/labels';
import { today } from '@/shared/members/periods';
import { DUE_STATES } from '@/shared/payments/due';
import { euro } from '@/shared/payments/labels';
import { feeOn } from '@/shared/payments/rules';

export const metadata = { title: 'Ödeme bekleyenler' };

const PER_PAGE = 50;
const TONE = { 'awaiting-payment': 'wait', lapsed: 'stop', soon: 'plain' } as const;

export default async function DuePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireLevel('payments', 'view');
  const me = await requireLevel('members', 'view');
  const [members, payments, years, seesRules, query] = await Promise.all([allRows(me), allPayments(me), feeYears(), mayI('rules', 'view'), searchParams]);
  const get = (name: string) => (typeof query[name] === 'string' ? query[name].trim().slice(0, 100) : '');
  const filter = { ara: get('ara'), durum: Object.hasOwn(DUE_STATES, get('durum')) ? get('durum') : '' };
  const list = { path: '/aidat/bekleyenler', filter };
  const found = search(dueRows(members), filter.ara).filter((row) => !filter.durum || row.due === filter.durum);
  const pages = Math.max(Math.ceil(found.length / PER_PAGE), 1);
  const page = Math.min(Math.max(Math.trunc(Number(query.sayfa)) || 1, 1), pages);

  return (
    <>
      <Top current="/aidat/bekleyenler" />
      <main className="page">
        <div>
          <h1>Ödeme bekleyenler</h1>
          <p className="text-sm text-muted">Henüz ödemeyenler, süresi dolanlar ve yakında dolacaklar. Ödeme girmek için ada dokun.</p>
          <p className="links">
            <Link href="/mesajlar?durum=by-hand">WhatsApp ile gönderilecek mesajlar</Link>
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- Payload has its own root layout, so this is always a full page load */}
            {seesRules && <a href="/cms/globals/renewal-rules">Hatırlatma günleri</a>}
          </p>
        </div>
        <div className="card gap-3 px-4 py-4">
          <Search {...list} name="ara" label="Üye adı, numarası veya ödeme açıklaması" />
          <div className="flex flex-wrap gap-2"><Choice {...list} name="durum" label="Durum" options={[['', 'Hepsi'], ...Object.entries(DUE_STATES)]} /></div>
        </div>
        <p className="text-sm text-muted" role="status">{found.length} üye bulundu. {Object.values(filter).some(Boolean) && <Link href={list.path}>Filtreyi temizle</Link>}</p>
        {found.length > 0 && (
          <ul className="card gap-0 py-2">
            {found.slice((page - 1) * PER_PAGE, page * PER_PAGE).map((row) => {
              const open = openPart(payments, row.id);
              const toPay = open?.missing ?? feeOn(years, row.feeType, today());
              return (
                <li key={row.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3.5 gap-y-1 border-t border-line py-3 wrap-anywhere first:border-0 sm:grid-cols-[minmax(0,1fr)_110px_190px]">
                  <div>
                    <Link className="inline-flex min-h-6 items-center font-semibold" href={`/uyeler/${row.id}#odemeler`}>{row.firstName} {row.lastName}</Link>
                    <span className="block text-sm text-muted">
                      {[row.memberNumber && memberNumberText(row.memberNumber), FEE_TYPES[row.feeType], row.validUntil && `Bitiş ${dateText(row.validUntil)}`, open && `${euro(open.paid)} ödedi, kalan tutar`].filter(Boolean).join(' · ')}
                    </span>
                  </div>
                  <b className="text-right tabular-nums">{toPay === null ? 'Tutar yok' : euro(toPay)}</b>
                  <span className="col-span-2 sm:col-span-1 sm:justify-self-end"><Badge tone={TONE[row.due]}>{DUE_STATES[row.due]}</Badge></span>
                </li>
              );
            })}
          </ul>
        )}
        {pages > 1 && (
          <nav className="links" aria-label="Sayfalar">
            {page > 1 && <Link href={addressOf(list.path, filter, page - 1)}>Önceki</Link>}
            <span>Sayfa {page} / {pages}</span>
            {page < pages && <Link href={addressOf(list.path, filter, page + 1)}>Sonraki</Link>}
          </nav>
        )}
      </main>
    </>
  );
}
