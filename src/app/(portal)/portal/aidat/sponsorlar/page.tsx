import Link from 'next/link';
import { addressOf } from '@/portal/address';
import { Badge } from '@/portal/badge';
import { Choice } from '@/portal/filters';
import { mayI, payloadClient, requireLevel } from '@/portal/session';
import { ContributionForm } from '@/portal/sponsors/form';
import { Top } from '@/portal/top';
import { dateText } from '@/shared/members/labels';
import { today } from '@/shared/members/periods';
import { dayInBelgium } from '@/shared/members/status';
import { euro } from '@/shared/payments/labels';
import { CONTRIBUTION_STATES, contributionTotals } from '@/shared/sponsors/contributions';

export const metadata = { title: 'Sponsor ödemeleri' };

const TONE = { pledged: 'wait', paid: 'good', cancelled: 'plain' } as const;

export default async function SponsorPaymentsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await requireLevel('payments', 'view');
  const [payload, mayEdit, seesContent, query] = [await payloadClient(), await mayI('payments', 'edit'), await mayI('content', 'view'), await searchParams];
  const [{ docs: all }, { docs: sponsors }] = await Promise.all([
    payload.find({ collection: 'sponsor-contributions', sort: ['-year', 'id'], pagination: false, depth: 0, user, overrideAccess: false }),
    // Only the names, which are on the site as well, so the treasurer needs no access to the content.
    payload.find({ collection: 'sponsors', sort: 'name', pagination: false, depth: 0, select: { name: true } }),
  ]);
  const names = new Map(sponsors.map(({ id, name }) => [id, name]));
  const totals = contributionTotals(all);
  const filter = { yil: totals.find(({ year }) => String(year) === query.yil) ? String(query.yil) : '', durum: Object.keys(CONTRIBUTION_STATES).find((state) => state === query.durum) ?? '' };
  const found = all.filter(({ year, state }) => (!filter.yil || String(year) === filter.yil) && (!filter.durum || state === filter.durum));
  const list = { path: '/aidat/sponsorlar', filter };
  const choices = sponsors.map(({ id, name }): [string, string] => [String(id), name]);
  const day = today();
  return (
    <>
      <Top current="/aidat/sponsorlar" />
      <main className="page">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1>Sponsor ödemeleri</h1>
            <p className="text-sm text-muted">Bu tutarları sitede kimse görmez, içerik editörü de görmez.</p>
          </div>
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- Payload has its own root layout, so this is always a full page load */}
          {seesContent && <p className="links"><a href="/cms/collections/sponsors">Sponsorlar ve logolar</a></p>}
        </div>
        {totals.length > 0 && (
          <section className="card gap-1 py-4" aria-labelledby="yillar">
            <h2 id="yillar">Yıllara göre</h2>
            <ul>
              {totals.map(({ year, pledged, paid, open, cancelled }) => (
                <li key={year} className="grid grid-cols-[70px_minmax(0,1fr)] items-baseline gap-x-3.5 border-t border-line py-2.5 tabular-nums first:border-0 sm:grid-cols-[70px_120px_minmax(0,1fr)]">
                  <Link className="inline-flex min-h-6 items-center font-semibold" href={addressOf(list.path, { yil: String(year) })} aria-label={`${year} sponsor ödemelerini göster`}>{year}</Link>
                  <b className="text-lg">{euro(paid)}</b>
                  <span className="col-span-2 text-sm text-muted sm:col-span-1">Söz verilen {euro(pledged)} · Beklenen {euro(open)}{cancelled > 0 && ` · İptal ${euro(cancelled)}`}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
        {mayEdit && (
          <section className="card">
            {choices.length ? (
              <details>
                <summary>Yeni sponsor ödemesi</summary>
                <div className="pt-2"><ContributionForm sponsors={choices} today={day} first={{ sponsor: '', year: day.slice(0, 4), amount: '', state: 'pledged', paidOn: '', agreed: '' }} /></div>
              </details>
            ) : <p>Önce İçerik bölümünde bir sponsor ekle. Sonra tutarını buraya yazabilirsin.</p>}
          </section>
        )}
        {all.length > 0 && (
          <div className="flex flex-wrap gap-2">
            <Choice {...list} name="yil" label="Yıl" options={[['', 'Hepsi'], ...totals.map(({ year }): [string, string] => [String(year), String(year)])]} />
            <Choice {...list} name="durum" label="Durum" options={[['', 'Hepsi'], ...Object.entries(CONTRIBUTION_STATES)]} />
          </div>
        )}
        {found.length === 0 ? <p className="text-sm text-muted">{all.length ? 'Bu filtreyle kayıt yok.' : 'Henüz sponsor ödemesi yok.'}</p> : (
          <ul className="card gap-0 py-2">
            {found.map(({ id, sponsor, year, amount, state, paidOn, agreed }) => {
              const name = names.get(sponsor as number) ?? `Sponsor ${sponsor}`;
              return (
                <li key={id} className="grid gap-1 border-t border-line py-3 wrap-anywhere first:border-0">
                  <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3.5 gap-y-1 sm:grid-cols-[70px_minmax(0,1fr)_110px_110px]">
                    <span className="col-span-2 text-sm text-muted tabular-nums sm:col-span-1">{year}</span>
                    <div>
                      <b>{name}</b>
                      <span className="block text-sm text-muted">{[paidOn && `${dateText(paidOn)} tarihinde ödendi`, agreed].filter(Boolean).join(' · ')}</span>
                    </div>
                    <b className={`text-right tabular-nums ${state === 'cancelled' ? 'text-muted line-through' : ''}`}>{euro(amount)}</b>
                    <span className="col-span-2 sm:col-span-1 sm:justify-self-end"><Badge tone={TONE[state]}>{CONTRIBUTION_STATES[state]}</Badge></span>
                  </div>
                  {mayEdit && (
                    <details>
                      <summary aria-label={`Değiştir: ${name}, ${year}`}>Değiştir</summary>
                      <div className="pt-2"><ContributionForm id={id} sponsors={choices} today={day} first={{ sponsor: String(sponsor), year: String(year), amount: String(amount).replace('.', ','), state, paidOn: paidOn ? dayInBelgium(paidOn) : '', agreed: agreed ?? '' }} /></div>
                    </details>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </main>
    </>
  );
}
