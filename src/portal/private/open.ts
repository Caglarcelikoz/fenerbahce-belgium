import type { Payload } from 'payload';
import { fileOf } from '@/shared/files/private-files';
import { privateLink } from '@/shared/files/storage';
import type { FileKind } from '@/shared/files/uploads';

const answer = (status: number, headers = {}) => new Response(null, { status, headers: { 'cache-control': 'private, no-store', 'referrer-policy': 'no-referrer', ...headers } });

/** Sends the browser on to a link that works for a minute. The caller has checked who asks. */
export async function openFile(payload: Payload, id: string, kind: FileKind, before?: (member: number) => Promise<void>) {
  const file = /^\d{1,9}$/.test(id) ? await fileOf(payload, Number(id), kind) : undefined;
  if (!file) return answer(404);
  await before?.(Number(id));
  return answer(302, { location: privateLink(file.name) });
}
