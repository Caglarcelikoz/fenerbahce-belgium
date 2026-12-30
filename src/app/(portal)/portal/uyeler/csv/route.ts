import { createLocalReq } from 'payload';
import { choose, readFilter, toCsv } from '@/portal/members/list';
import { allRows } from '@/portal/members/rows';
import { payloadClient, requireLevel } from '@/portal/session';
import { log } from '@/shared/collections/log-entries';
import { today } from '@/shared/members/periods';

/** The list as it is filtered now. Personal data leaves the portal here, so the log says who took it. */
export async function GET(request: Request) {
  const me = await requireLevel('members', 'view');
  const rows = choose(await allRows(me), readFilter(Object.fromEntries(new URL(request.url).searchParams)));
  await log(await createLocalReq({ user: me }, await payloadClient()), { action: 'exported', details: `${rows.length} üye` });
  return new Response(toCsv(rows), {
    headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': `attachment; filename="uyeler-${today()}.csv"`, 'cache-control': 'no-store' },
  });
}
