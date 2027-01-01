import Link from 'next/link';
import { addressOf } from '@/portal/address';
import { Badge } from '@/portal/badge';
import { Choice } from '@/portal/filters';
import { payloadClient, requireLevel } from '@/portal/session';
import { Top } from '@/portal/top';
import { askedOf } from '@/shared/applications/missing';
import { APPLICATION_STATES } from '@/shared/collections/applications';
import { dateText } from '@/shared/members/labels';
import { placeText } from '@/shared/members/places';

export const metadata = { title: 'Başvurular' };

const PER_PAGE = 50;
const TONES = { open: 'wait', approved: 'good', rejected: 'stop' } as const;

/** Shows what still needs a decision, unless another state is chosen. */
export default async function ApplicationsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const me = await requireLevel('members', 'view');
  const query = await searchParams;
  const page = Math.max(Math.trunc(Number(query.sayfa)) || 1, 1);
  const wanted = ['approved', 'rejected', 'hepsi'].find((state) => state === query.durum) ?? '';
  const list = { path: '/basvurular', filter: { durum: wanted } };
  const { docs, totalDocs, hasPrevPage, hasNextPage } = await (await payloadClient()).find({
    collection: 'applications', where: wanted === 'hepsi' ? {} : { state: { equals: wanted || 'open' } }, sort: '-createdAt', limit: PER_PAGE, page, depth: 0, user: me, overrideAccess: false,
    select: { firstName: true, lastName: true, country: true, province: true, city: true, createdAt: true, state: true, missing: true },
  });
  const { docs: references } = await (await payloadClient()).find({
    collection: 'application-references', where: { and: [{ application: { in: docs.map(({ id }) => id) } }, { replacedAt: { exists: false } }] }, sort: 'position', pagination: false, depth: 0, user: me, overrideAccess: false,
    select: { application: true, name: true, state: true },
  });
  const vouched = (id: number) => {
    const own = references.filter(({ application }) => application === id);
    return own.length > 0 && `Referanslar: ${own.map(({ name }) => name).join(', ')} (${own.length} referanstan ${own.filter(({ state }) => state === 'confirmed').length} onay)`;
  };
  return (
    <>
      <Top current="/basvurular" />
      <main className="page">
        <div>
          <h1>Başvurular</h1>
          <p className="text-sm text-muted">{totalDocs ? `${totalDocs} başvuru, en yenisi üstte.` : wanted ? 'Bu durumda başvuru yok.' : 'Karar bekleyen başvuru yok. Sitedeki formdan gelenler burada görünür.'}</p>
        </div>
        <div className="flex"><Choice {...list} name="durum" label="Durum" options={[['', 'Karar bekleyenler'], ['approved', 'Onaylananlar'], ['rejected', 'Reddedilenler'], ['hepsi', 'Hepsi']]} /></div>
        {docs.length > 0 && (
          <ul className="card gap-0 py-2">
            {docs.map((row) => (
              <li key={row.id} className="grid gap-x-3.5 gap-y-1.5 border-t border-line py-3 wrap-anywhere first:border-0 sm:grid-cols-[110px_minmax(0,1fr)_auto] sm:items-center">
                <span className="text-sm text-muted tabular-nums">{dateText(row.createdAt)}</span>
                <div>
                  <Link className="inline-flex min-h-6 items-center font-semibold" href={`/basvurular/${row.id}`}>{row.firstName} {row.lastName}</Link>
                  <span className="block text-sm text-muted">{[placeText(row), vouched(row.id)].filter(Boolean).join(' · ')}</span>
                </div>
                <Badge tone={TONES[row.state]}>{row.state === 'open' && askedOf(row).length ? 'Adaydan bilgi bekleniyor' : APPLICATION_STATES[row.state]}</Badge>
              </li>
            ))}
          </ul>
        )}
        {(hasPrevPage || hasNextPage) && (
          <nav className="links" aria-label="Sayfalar">
            {hasPrevPage && <Link href={addressOf(list.path, list.filter, page - 1)}>Önceki</Link>}
            {hasNextPage && <Link href={addressOf(list.path, list.filter, page + 1)}>Sonraki</Link>}
          </nav>
        )}
      </main>
    </>
  );
}
