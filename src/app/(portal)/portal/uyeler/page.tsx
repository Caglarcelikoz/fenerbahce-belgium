import Link from 'next/link';
import { addressOf } from '@/portal/address';
import { Choice, Search } from '@/portal/filters';
import { accountTotals, choose, isCurrent, readFilter } from '@/portal/members/list';
import { AccountBadge, StatusBadge } from '@/portal/members/badges';
import { allRows } from '@/portal/members/rows';
import { mayI, requireLevel } from '@/portal/session';
import { Top } from '@/portal/top';
import { ACCOUNT_LABELS, type AccountStatus, dateText, FEE_TYPES, memberNumberText, STATUS_LABELS } from '@/shared/members/labels';
import { COUNTRIES, placeText, PROVINCES } from '@/shared/members/places';

export const metadata = { title: 'Üyeler' };

const PER_PAGE = 50;
const ALL: [string, string] = ['', 'Hepsi'];

export default async function MembersPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const me = await requireLevel('members', 'view');
  const [rows, mayEdit, query] = [await allRows(me), await mayI('members', 'edit'), await searchParams];
  const filter = readFilter(query);
  const list = { path: '/uyeler', filter };
  const found = choose(rows, filter);
  const totals = accountTotals(rows);
  const pages = Math.max(Math.ceil(found.length / PER_PAGE), 1);
  const page = Math.min(Math.max(Math.trunc(Number(query.sayfa)) || 1, 1), pages);
  const countries = COUNTRIES.filter(({ value }) => rows.some((row) => row.country === value));

  return (
    <>
      <Top current="/uyeler" />
      <main className="page">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1>Üyeler</h1>
            <p className="text-sm text-muted">{rows.filter(isCurrent).length} güncel üye. Üyelikten çıkarılanlar yalnızca o durum seçilince görünür.</p>
          </div>
          <p className="links">
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- Payload has its own root layout, so this is always a full page load */}
            {mayEdit && <a href="/cms/collections/members/create">Üye ekle</a>}
            {mayEdit && <Link href="/uyeler/hesaplar">Hesap bağlantıları</Link>}
            <a href={addressOf('/uyeler/csv', filter)} download>CSV indir</a>
          </p>
        </div>
        <nav aria-label="Üye hesapları" className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {(Object.keys(ACCOUNT_LABELS) as AccountStatus[]).map((state) => (
            <Link key={state} href={filter.hesap === state ? '/uyeler' : addressOf('/uyeler', { hesap: state })} aria-current={filter.hesap === state ? 'true' : undefined}
              className="card gap-0 px-4 py-3 no-underline aria-[current=true]:inset-ring-2 aria-[current=true]:inset-ring-navy">
              <b className="text-xl tabular-nums">{totals[state]}</b><span className="text-sm text-muted">{ACCOUNT_LABELS[state]}</span>
            </Link>
          ))}
        </nav>
        <div className="card gap-3 px-4 py-4">
          <Search {...list} name="ara" label="Ad, numara, telefon, e-posta veya ödeme açıklaması" />
          <div className="flex flex-wrap gap-2">
            <Choice {...list} name="durum" label="Durum" options={[['', 'Güncel üyeler'], ...Object.entries(STATUS_LABELS), ['hepsi', 'Hepsi']]} />
            <Choice {...list} name="hesap" label="Hesap" options={[ALL, ...Object.entries(ACCOUNT_LABELS)]} />
            <Choice {...list} name="ulke" label="Ülke" options={[ALL, ...countries.map(({ value, label }): [string, string] => [value, label])]} />
            <Choice {...list} name="bolge" label="Bölge" options={[ALL, ...Object.entries(PROVINCES)]} />
            <Choice {...list} name="aidat" label="Aidat türü" options={[ALL, ...Object.entries(FEE_TYPES)]} />
            <Choice {...list} name="aile" label="Aile" options={[ALL, ['var', 'Ailesi bağlı']]} />
            <Choice {...list} name="kart" label="Üye kartı" options={[ALL, ['yok', 'Basılmamış']]} />
          </div>
        </div>
        <p className="text-sm text-muted" role="status">{found.length} üye bulundu. {Object.values(filter).some(Boolean) && <Link href="/uyeler">Filtreyi temizle</Link>}</p>
        {found.length > 0 && (
          <ul className="card gap-0 py-2">
            {found.slice((page - 1) * PER_PAGE, page * PER_PAGE).map((row) => (
              <li key={row.id} className="grid gap-x-3.5 gap-y-1.5 border-t border-line py-3 wrap-anywhere first:border-0 sm:grid-cols-[90px_minmax(0,1fr)_auto] sm:items-center">
                <span className="text-sm text-muted tabular-nums">{row.memberNumber ? memberNumberText(row.memberNumber) : 'Numara yok'}</span>
                <div>
                  <Link className="inline-flex min-h-6 items-center font-semibold" href={`/uyeler/${row.id}`}>{row.firstName} {row.lastName}</Link>
                  <span className="block text-sm text-muted">
                    {[FEE_TYPES[row.feeType], placeText(row), row.validUntil && `${dateText(row.validUntil)} tarihine kadar`, row.congressMember && 'Kongre üyesi'].filter(Boolean).join(' · ')}
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5 sm:justify-end"><StatusBadge state={row.state} /><AccountBadge state={row.accountStatus} /></div>
              </li>
            ))}
          </ul>
        )}
        {pages > 1 && (
          <nav className="links" aria-label="Sayfalar">
            {page > 1 && <Link href={addressOf('/uyeler', filter, page - 1)}>Önceki</Link>}
            <span>Sayfa {page} / {pages}</span>
            {page < pages && <Link href={addressOf('/uyeler', filter, page + 1)}>Sonraki</Link>}
          </nav>
        )}
      </main>
    </>
  );
}
