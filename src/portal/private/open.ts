import { createLocalReq } from 'payload';
import { payloadClient, requireLevel } from '@/portal/session';
import { log } from '@/shared/collections/log-entries';
import { fileOf } from '@/shared/files/private-files';
import { privateLink } from '@/shared/files/storage';
import type { FileKind } from '@/shared/files/uploads';
import { type Owner, recordOf } from '@/shared/owner';

type Context = { params: Promise<{ id: string }> };

const answer = (status: number, headers = {}) => new Response(null, { status, headers: { 'cache-control': 'private, no-store', 'referrer-policy': 'no-referrer', ...headers } });

/** The answer to an address such as /uyeler/12/foto: on to a link that works for a minute. */
export const opens = (kind: FileKind, ownerOf: (id: number) => Owner) => async (_: Request, { params }: Context) => {
  const me = await (kind === 'identity' ? requireLevel('identity', 'edit') : requireLevel('members', 'view'));
  const [payload, { id }] = [await payloadClient(), await params];
  const owner = ownerOf(Number(id));
  const file = /^\d{1,9}$/.test(id) ? await fileOf(payload, owner, kind) : undefined;
  if (!file) return answer(404);
  // Written down before it opens, so nobody sees an identity document without a trace.
  if (kind === 'identity') await log(await createLocalReq({ user: me }, payload), { action: 'identity-opened', ...recordOf(owner), details: 'identity-copy' });
  return answer(302, { location: privateLink(file.name) });
};
