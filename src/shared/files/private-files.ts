import { randomUUID } from 'node:crypto';
import type { Payload, PayloadRequest, Where } from 'payload';
import { belongsTo, type Owner, recordOf } from '@/shared/owner';
import { acceptFile, type FileKind } from './uploads';
import { putFile, removeFile } from './storage';

const allOf = (owner: Owner, kind?: FileKind): Where => ({ and: [belongsTo(owner), ...(kind ? [{ kind: { equals: kind } }] : [])] });

/** The file of this kind that is ready to open. */
export const fileOf = async (payload: Payload, owner: Owner, kind: FileKind, req?: PayloadRequest) =>
  (await payload.find({ collection: 'private-files', where: { and: [allOf(owner, kind), { ready: { equals: true } }] }, sort: '-id', limit: 1, depth: 0, req })).docs[0];

/**
 * Puts a file in storage that belongs to nobody yet. Gives null for one we do not accept.
 * Noted down first: whatever goes wrong before `giveFile`, the hourly job still knows about it and removes it.
 */
export async function storeFile(payload: Payload, kind: FileKind, content: Buffer) {
  const file = await acceptFile(kind, content);
  if (!file) return null;
  const name = `${kind}/${randomUUID()}.${file.extension}`;
  const { id } = await payload.create({ collection: 'private-files', data: { kind, name, ready: false } });
  await putFile('private', name, file.content, file.type);
  return id;
}

export const giveFile = (payload: Payload, id: number, owner: Owner, req?: PayloadRequest) => payload.update({ collection: 'private-files', id, data: { ...owner, ready: true }, req });

/** What an applicant sent stays with the member they become. The file itself does not move. */
export async function passFile(payload: Payload, from: Owner, to: { member: number }, kind: FileKind, req: PayloadRequest) {
  const file = await fileOf(payload, from, kind, req);
  if (file) await payload.update({ collection: 'private-files', id: file.id, data: { application: null, ...to }, req });
  return file?.id;
}

export const removeOthers = (payload: Payload, owner: Owner, kind: FileKind, keep: number) => removeWhere(payload, { and: [allOf(owner, kind), { id: { not_equals: keep } }] });

/** Gives false for a file we do not accept. The new one takes the place of the old one. */
export async function saveFile(payload: Payload, owner: Owner, kind: FileKind, content: Buffer) {
  const id = await storeFile(payload, kind, content);
  if (!id) return false;
  await giveFile(payload, id, owner);
  await removeWhere(payload, { and: [allOf(owner, kind), { id: { less_than: id } }] });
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

export const removeFiles = (payload: Payload, owner: Owner, kind?: FileKind, req?: PayloadRequest) => removeWhere(payload, allOf(owner, kind), req);

/** Every hour: identity documents that nobody checked in time or that were left behind after the decision, and uploads that stopped halfway. */
export async function removeExpired(payload: Payload) {
  const { copyDays } = await payload.findGlobal({ slug: 'identity-rules', depth: 0 });
  const before = (hours: number): Where => ({ createdAt: { less_than: new Date(Date.now() - hours * 3_600_000).toISOString() } });
  await removeWhere(payload, { and: [{ ready: { equals: false } }, before(1)] });
  await removeWhere(payload, { and: [{ kind: { equals: 'identity' } }, { 'application.state': { in: ['approved', 'rejected'] } }] });
  const expired = await removeWhere(payload, { and: [{ kind: { equals: 'identity' } }, before((copyDays ?? 30) * 24)] });
  for (const { member, application } of expired) {
    const about = application ? recordOf({ application: application as number }) : recordOf({ member: member as number });
    await payload.create({ collection: 'log-entries', data: { action: 'identity-deleted', ...about, details: 'identity-copy' } });
  }
}
