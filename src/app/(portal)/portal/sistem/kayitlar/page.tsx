import Link from 'next/link';
import type { CollectionSlug, Where } from 'payload';
import { payloadClient, requireLevel } from '@/portal/session';
import { describe } from '@/portal/system/details';
import { Top } from '@/portal/top';
import { LOG_ACTIONS } from '@/shared/collections/log-entries';

export const metadata = { title: 'Kayıtlar' };

const time = new Intl.DateTimeFormat('tr-TR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Europe/Brussels' });
const isDay = (day: string) => /^\d{4}-\d{2}-\d{2}$/.test(day) && !Number.isNaN(Date.parse(day));

/** Midnight in Belgium at the start of this day. */
function midnight(day: string, plus = 0) {
  const utc = new Date(`${day}T00:00:00Z`);
  utc.setUTCDate(utc.getUTCDate() + plus);
  const hour = Number(new Intl.DateTimeFormat('en-GB', { hour: '2-digit', timeZone: 'Europe/Brussels' }).format(utc));
  return new Date(utc.getTime() - hour * 3_600_000).toISOString();
}

export default async function LogPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const me = await requireLevel('system', 'view');
  const payload = await payloadClient();
  const query = await searchParams;
  const get = (name: string) => (typeof query[name] === 'string' ? query[name] : '');

  const by = Number(get('kisi')) || 0;
  const action = Object.keys(LOG_ACTIONS).find((name) => name === get('islem')) ?? '';
  const [from, to] = [get('ilk'), get('son')].map((day) => (isDay(day) ? day : ''));
  const and: Where[] = [];
  if (by) and.push({ by: { equals: by } });
  if (action) and.push({ action: { equals: action } });
  if (from) and.push({ createdAt: { greater_than_equal: midnight(from) } });
  if (to) and.push({ createdAt: { less_than: midnight(to, 1) } });

  const access = { user: me, overrideAccess: false } as const;
  const page = Math.min(Math.max(Math.trunc(Number(get('sayfa'))) || 1, 1), 10_000);
  const [entries, { docs: users }] = await Promise.all([
    payload.find({ collection: 'log-entries', where: { and }, sort: ['-createdAt', '-id'], limit: 50, page, depth: 0, ...access }),
    payload.find({ collection: 'board-users', sort: 'name', pagination: false, depth: 0, select: { name: true }, ...access }),
  ]);
  const names = new Map(users.map((user) => [user.id, user.name]));

  // The log holds only record numbers. Names are looked up now, and only what this person may see.
  const titles = new Map<string, string>();
  for (const slug of new Set(entries.docs.map((entry) => entry.collection).filter((name): name is string => !!name && name in payload.collections))) {
    const ids = entries.docs.filter((entry) => entry.collection === slug).map((entry) => entry.record);
    const found = await payload.find({ collection: slug as CollectionSlug, where: { id: { in: ids } }, pagination: false, depth: 0, ...access }).catch(() => ({ docs: [] }));
    for (const doc of found.docs as unknown as Record<string, unknown>[]) {
      const title = [doc.firstName, doc.lastName].filter(Boolean).join(' ') || doc[payload.collections[slug as CollectionSlug].config.admin.useAsTitle ?? 'id'];
      titles.set(`${slug}:${String(doc.id)}`, String(title));
    }
  }

  const link = (number: number) => {
    const search = new URLSearchParams(Object.entries({ kisi: by ? String(by) : '', islem: action, ilk: from, son: to, sayfa: String(number) }).filter(([, value]) => value));
    return `/sistem/kayitlar?${search}`;
  };

  return (
    <>
      <Top current="/sistem/kayitlar" />
      <main className="page">
        <div>
          <h1>Kayıtlar</h1>
          <p className="text-sm text-muted">Kim, neyi, ne zaman değiştirdi. Kayıtlar değiştirilemez ve silinemez.</p>
        </div>
        <form className="card">
          <div className="fields">
            <label>Kişi<select name="kisi" defaultValue={by || ''}><option value="">Herkes</option>{users.map((user) => <option key={user.id} value={user.id}>{user.name}</option>)}</select></label>
            <label>İşlem<select name="islem" defaultValue={action}><option value="">Hepsi</option>{Object.entries(LOG_ACTIONS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
            <label>İlk gün<input name="ilk" type="date" defaultValue={from} /></label>
            <label>Son gün<input name="son" type="date" defaultValue={to} /></label>
            <button>Filtrele</button>
          </div>
        </form>
        {entries.docs.length === 0 ? <p className="card">Kayıt bulunamadı.</p> : (
          <ul className="card gap-0 py-2">
            {entries.docs.map((entry) => {
              const config = entry.collection && entry.collection in payload.collections ? payload.collections[entry.collection as CollectionSlug].config : undefined;
              const settings = payload.config.globals.find(({ slug }) => slug === entry.collection);
              const label = typeof config?.labels.singular === 'string' ? config.labels.singular : entry.collection;
              const about = entry.about && entry.about === entry.by ? '' : entry.about ? names.get(Number(entry.about)) ?? `Kullanıcı ${entry.about}`
                : settings ? String(settings.label) : entry.collection ? `${label}: ${titles.get(`${entry.collection}:${entry.record}`) ?? `no. ${entry.record}`}` : '';
              const details = describe(entry.details, (config ?? settings)?.flattenedFields ?? payload.collections['board-users'].config.flattenedFields);
              return (
                <li key={entry.id} className="grid grid-cols-1 gap-x-3.5 gap-y-0.5 border-t border-line py-3 wrap-anywhere first:border-0 sm:grid-cols-[150px_minmax(0,1fr)]">
                  <time className="text-muted tabular-nums" dateTime={entry.createdAt}>{time.format(new Date(entry.createdAt))}</time>
                  <div><b>{entry.by ? names.get(Number(entry.by)) ?? `Kullanıcı ${entry.by}` : 'Sistem'}</b> · {LOG_ACTIONS[entry.action]}{about && ` · ${about}`}{details && <span className="block text-sm text-muted">{details}</span>}</div>
                </li>
              );
            })}
          </ul>
        )}
        {entries.totalPages > 1 && (
          <nav className="links" aria-label="Sayfalar">
            {entries.hasPrevPage && <Link href={link(page - 1)}>Daha yeni</Link>}
            <span>Sayfa {page} / {entries.totalPages}</span>
            {entries.hasNextPage && <Link href={link(page + 1)}>Daha eski</Link>}
          </nav>
        )}
      </main>
    </>
  );
}
