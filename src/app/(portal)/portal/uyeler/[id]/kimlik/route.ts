import { createLocalReq } from 'payload';
import { openFile } from '@/portal/private/open';
import { payloadClient, requireLevel } from '@/portal/session';
import { log } from '@/shared/collections/log-entries';

/** Written down before it opens, so nobody sees an identity document without a trace. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const me = await requireLevel('identity', 'edit');
  const payload = await payloadClient();
  return openFile(payload, (await params).id, 'identity', async (member) =>
    log(await createLocalReq({ user: me }, payload), { action: 'identity-opened', collection: 'members', record: String(member), details: 'identity-copy' }));
}
