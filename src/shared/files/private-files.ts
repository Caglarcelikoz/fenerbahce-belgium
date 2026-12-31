import { randomUUID } from 'node:crypto';
import type { Payload, PayloadRequest, Where } from 'payload';
import { acceptFile, type FileKind } from './uploads';
import { putFile, removeFile } from './storage';

const ofMember = (member: number, kind?: FileKind): Where => ({ and: [{ member: { equals: member } }, ...(kind ? [{ kind: { equals: kind } }] : [])] });

/** The file of this kind that is ready to open. */
export const fileOf = async (payload: Payload, member: number, kind: FileKind) =>
  (await payload.find({ collection: 'private-files', where: { and: [ofMember(member, kind), { ready: { equals: true } }] }, sort: '-id', limit: 1, depth: 0 })).docs[0];

/** Gives false for a file we do not accept. The new one takes the place of the old one. */
export async function saveFile(payload: Payload, member: number, kind: FileKind, content: Buffer) {
  const file = await acceptFile(kind, content);
  if (!file) return false;
  const name = `${kind}/${randomUUID()}.${file.extension}`;
  // Noted down first: whatever goes wrong after this, the hourly job still knows about the file and removes it.
  const { id } = await payload.create({ collection: 'private-files', data: { kind, member, name, ready: false } });
  await putFile('private', name, file.content, file.type);
  await payload.update({ collection: 'private-files', id, data: { ready: true } });
  await removeWhere(payload, { and: [ofMember(member, kind), { id: { less_than: id } }] });
  return true;
}

/** First from storage, then from the list, so a file that could not be removed is never forgotten. */
async function removeWhere(payload: Payload, where: Where, req?: PayloadRequest) {
  const { docs } = await payload.find({ collection: 'private-files', where, pagination: false, depth: 0, req });
  for (const { id, name } of docs) {
    await removeFile('private', name);
    await payload.delete({ collection: 'private-files', id, req });
  }
  return docs;
}

export const removeFiles = (payload: Payload, member: number, kind?: FileKind, req?: PayloadRequest) => removeWhere(payload, ofMember(member, kind), req);

/** Every hour: identity documents that nobody checked in time, and uploads that stopped halfway. */
export async function removeExpired(payload: Payload) {
  const { copyDays } = await payload.findGlobal({ slug: 'identity-rules', depth: 0 });
  const before = (hours: number): Where => ({ createdAt: { less_than: new Date(Date.now() - hours * 3_600_000).toISOString() } });
  await removeWhere(payload, { and: [{ ready: { equals: false } }, before(1)] });
  const expired = await removeWhere(payload, { and: [{ kind: { equals: 'identity' } }, before((copyDays ?? 30) * 24)] });
  for (const { member } of expired) {
    await payload.create({ collection: 'log-entries', data: { action: 'identity-deleted', collection: 'members', record: String(member), details: 'identity-copy' } });
  }
}
