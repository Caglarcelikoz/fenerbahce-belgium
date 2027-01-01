import { createLocalReq } from 'payload';
import { csvAnswer } from '@/portal/csv';
import { registrationsOf, table } from '@/portal/events/list';
import { payloadClient, requireLevel } from '@/portal/session';
import { log } from '@/shared/collections/log-entries';

/** Everyone on the list, with the answers. Personal data leaves the portal here, so the log says who took it. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const me = await requireLevel('door', 'view');
  const { id } = await params;
  const payload = await payloadClient();
  const event = /^[1-9]\d{0,8}$/.test(id) ? await payload.findByID({ collection: 'events', id: Number(id), depth: 0, disableErrors: true, select: { startsAt: true } }) : null;
  if (!event) return new Response('Not Found', { status: 404 });
  const rows = await registrationsOf(payload, event.id, me);
  await log(await createLocalReq({ user: me }, payload), { action: 'exported', collection: 'events', record: id, details: `${rows.length} kayıt` });
  return csvAnswer(`etkinlik-${id}`, table(rows));
}
