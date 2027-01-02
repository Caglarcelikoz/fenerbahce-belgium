import Link from 'next/link';
import { addressOf } from '@/portal/address';
import { Choice, Search } from '@/portal/filters';
import { PaymentBadge } from '@/portal/payments/badge';
import { choosePayments, readPaymentFilter, yearTotals } from '@/portal/payments/list';
import { accountKnown, allPayments, membersIfAllowed } from '@/portal/payments/rows';
import { mayI, requireLevel } from '@/portal/session';
import { Top } from '@/portal/top';
import { dateText, FEE_TYPES, type FeeType, memberNumberText } from '@/shared/members/labels';
import { euro, SAVED_METHODS, PAYMENT_STATES } from '@/shared/payments/labels';

export const metadata = { title: 'Aidat ve ödemeler' };

const PER_PAGE = 50;
const ALL: [string, string] = ['', 'Hepsi'];

export default async function PaymentsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const me = await requireLevel('payments', 'view');
  const [payments, members, seesMembers, seesRules, hasAccount, query] = await Promise.all([allPayments(me), membersIfAllowed(me), mayI('members', 'view'), mayI('rules', 'view'), accountKnown(), searchParams]);
  const filter = readPaymentFilter(query);
  const list = { path: '/aidat', filter };
  const totals = yearTotals(payments);
  const found = choosePayments(payments, filter, members);
  const people = new Map(members.map((member) => [member.id, member]));
  const pages = Math.max(Math.ceil(found.length / PER_PAGE), 1);
  const page = Math.min(Math.max(Math.trunc(Number(query.sayfa)) || 1, 1), pages);

  return (
    <>
      <Top current="/aidat" />
      <main className="page">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1>Aidat ve ödemeler</h1>
            <p className="text-sm text-muted">Yeni ödemeyi üyenin sayfasından girersin{seesMembers && <>. Üyeyi <Link href="/uyeler">Üyeler</Link> sayfasında banka ekstresindeki açıklamayla bulursun</>}.</p>
          </div>
          {/* eslint-disable @next/next/no-html-link-for-pages -- Payload has its own root layout, so this is always a full page load */}
          <p className="links">{seesRules && <><a href="/cms/collections/fees">Aidat tutarları</a><a href="/cms/globals/payment-details">Banka hesabı</a></>}{seesMembers && <a href="/aidat/excel" download>Excel dosyası indir</a>}</p>
          {/* eslint-enable @next/next/no-html-link-for-pages */}
        </div>
        {!hasAccount && <p className="card text-sm">Banka hesabı henüz girilmemiş. O zamana kadar üyeler ödeme sayfasında hesap numarası ve QR kodu göremez.</p>}
        {totals.length > 0 && (
          <section className="card gap-1 py-4" aria-labelledby="yillar">
            <h2 id="yillar">Yıllara göre gelir</h2>
            <p className="text-sm text-muted">Ödeme tarihine göre. Geri alınanlar sayılmaz.</p>
            <ul>
              {totals.map(({ year, count, total, fee, support, bank, cash, unknown, types }) => (
                <li key={year} className="grid grid-cols-[70px_minmax(0,1fr)] items-baseline gap-x-3.5 border-t border-line py-2.5 tabular-nums first:border-0 sm:grid-cols-[70px_120px_minmax(0,1fr)]">
                  <Link className="inline-flex min-h-6 items-center font-semibold" href={addressOf('/aidat', { yil: year })} aria-label={`${year} ödemelerini göster`}>{year}</Link>
                  <b className="text-lg">{euro(total)}</b>
                  <span className="col-span-2 text-sm text-muted sm:col-span-1">Aidat {euro(fee)} · Destek {euro(support)} · Banka {euro(bank)} · Nakit {euro(cash)}{unknown > 0 && ` · Yöntem bilinmiyor ${euro(unknown)}`} · {count} ödeme</span>
                  <span className="col-span-2 text-sm text-muted sm:col-start-3 sm:col-span-1">{(Object.keys(FEE_TYPES) as FeeType[]).filter((type) => types[type]).map((type) => `${FEE_TYPES[type]} ${euro(types[type]!)}`).join(' · ')}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
        <div className="card gap-3 px-4 py-4">
          {seesMembers && <Search {...list} name="ara" label="Üye adı, numarası veya ödeme açıklaması" />}
          <div className="flex flex-wrap gap-2">
            <Choice {...list} name="yil" label="Yıl" options={[ALL, ...[...new Set(payments.map(({ paidOn }) => paidOn.slice(0, 4)))].map((year): [string, string] => [year, year])]} />
            <Choice {...list} name="yontem" label="Yöntem" options={[ALL, ...Object.entries(SAVED_METHODS)]} />
            <Choice {...list} name="durum" label="Durum" options={[ALL, ...Object.entries(PAYMENT_STATES)]} />
          </div>
        </div>
        <p className="text-sm text-muted" role="status">{found.length} ödeme bulundu. {Object.values(filter).some(Boolean) && <Link href="/aidat">Filtreyi temizle</Link>}</p>
        {found.length > 0 && (
          <ul className="card gap-0 py-2">
            {found.slice((page - 1) * PER_PAGE, page * PER_PAGE).map((payment) => {
              const person = people.get(payment.member);
              return (
                <li key={payment.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3.5 gap-y-1 border-t border-line py-3 wrap-anywhere first:border-0 sm:grid-cols-[100px_minmax(0,1fr)_110px_110px]">
                  <span className="col-span-2 text-sm text-muted tabular-nums sm:col-span-1">{payment.dayUnknown ? `${payment.paidOn.slice(0, 4)}, tarih yok` : dateText(payment.paidOn)}</span>
                  <div>
                    {person ? <Link className="inline-flex min-h-6 items-center font-semibold" href={`/uyeler/${person.id}#odemeler`}>{person.firstName} {person.lastName}</Link> : <b>Üye kaydı {payment.member}</b>}
                    <span className="block text-sm text-muted">{[person?.memberNumber && memberNumberText(person.memberNumber), SAVED_METHODS[payment.method], payment.support > 0 && `${euro(payment.support)} destek`].filter(Boolean).join(' · ')}</span>
                  </div>
                  <b className={`text-right tabular-nums ${payment.state === 'reversed' ? 'text-muted line-through' : ''}`}>{euro(payment.amount)}</b>
                  <span className="col-span-2 sm:col-span-1 sm:justify-self-end"><PaymentBadge state={payment.state} /></span>
                </li>
              );
            })}
          </ul>
        )}
        {pages > 1 && (
          <nav className="links" aria-label="Sayfalar">
            {page > 1 && <Link href={addressOf('/aidat', filter, page - 1)}>Önceki</Link>}
            <span>Sayfa {page} / {pages}</span>
            {page < pages && <Link href={addressOf('/aidat', filter, page + 1)}>Sonraki</Link>}
          </nav>
        )}
      </main>
    </>
  );
}
