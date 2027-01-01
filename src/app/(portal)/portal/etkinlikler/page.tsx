import { sql } from '@payloadcms/db-postgres';
import Link from 'next/link';
import { Badge } from '@/portal/badge';
import { EVENT, titleOf } from '@/portal/events/list';
import { Choice } from '@/portal/filters';
import { mayI, payloadClient, requireLevel } from '@/portal/session';
import { Top } from '@/portal/top';
import { eventTime } from '@/shared/events/events';
import { isOnline } from '@/shared/events/registrations';

export const metadata = { title: 'Etkinlik kayıtları' };

type Counted = { event_id: number; taken: number; waiting: number; unpaid: number };

export default async function EventsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireLevel('door', 'view');
  const [payload, seesContent, query] = [await payloadClient(), await mayI('content', 'view'), await searchParams];
  const filter = { zaman: query.zaman === 'gecmis' ? 'gecmis' : '' };
  const past = filter.zaman === 'gecmis';
  const border = new Date(new Date().getTime() - 12 * 3_600_000).toISOString(); // an evening stays on top until it is over
  const [{ docs: events }, { rows }] = await Promise.all([
    payload.find({ collection: 'events', where: { startsAt: past ? { less_than: border } : { greater_than_equal: border } }, sort: past ? '-startsAt' : 'startsAt', limit: 200, locale: 'all', depth: 0, select: EVENT }),
    payload.db.drizzle.execute(sql`
      SELECT event_id, coalesce(sum(places) FILTER (WHERE state = 'registered'), 0)::int AS taken, (count(*) FILTER (WHERE state = 'waiting'))::int AS waiting,
        (count(*) FILTER (WHERE state = 'registered' AND amount > 0 AND paid_on IS NULL))::int AS unpaid
      FROM event_registrations GROUP BY event_id`),
  ]);
  const counts = new Map((rows as Counted[]).map((row) => [row.event_id, row]));
  return (
    <>
      <Top current="/etkinlikler" />
      <main className="page">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1>Etkinlik kayıtları</h1>
            <p className="text-sm text-muted">Kim geliyor, kim bekliyor, kim ödedi. Metin, afiş ve kontenjan İçerik bölümünde.</p>
          </div>
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- Payload has its own root layout, so this is always a full page load */}
          {seesContent && <a className="button" href="/cms/collections/events">Etkinlikleri düzenle</a>}
        </div>
        <div className="flex flex-wrap gap-2"><Choice path="/etkinlikler" filter={filter} name="zaman" label="Zaman" options={[['', 'Gelecek etkinlikler'], ['gecmis', 'Geçmiş etkinlikler']]} /></div>
        {events.length === 0 ? <p className="text-sm text-muted">Burada etkinlik yok.</p> : (
          <ul className="card gap-0 py-2">
            {events.map((event) => {
              const { taken, waiting, unpaid } = counts.get(event.id) ?? { taken: 0, waiting: 0, unpaid: 0 };
              return (
                <li key={event.id} className="grid items-center gap-x-4 gap-y-1 border-t border-line py-3 wrap-anywhere first:border-0 sm:grid-cols-[minmax(0,1fr)_110px_auto]">
                  <div>
                    <Link className="inline-flex min-h-6 items-center font-semibold" href={`/etkinlikler/${event.id}`}>{titleOf(event)}</Link>
                    <span className="block text-sm text-muted">{eventTime(event.startsAt)} · {event.place}</span>
                  </div>
                  <b className="tabular-nums">{taken}{event.capacity ? ` / ${event.capacity}` : ''} kişi</b>
                  <span className="flex flex-wrap gap-1.5 sm:justify-end">
                    {!isOnline(event) && <Badge tone="plain">Taslak</Badge>}
                    {waiting > 0 && <Badge tone="wait">{`${waiting} yedek`}</Badge>}
                    {unpaid > 0 && <Badge tone="wait">{`${unpaid} ödenmedi`}</Badge>}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </main>
    </>
  );
}
