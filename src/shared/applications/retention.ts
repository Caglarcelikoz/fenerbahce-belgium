import { sql } from '@payloadcms/db-postgres';
import type { Payload } from 'payload';
import { log } from '@/shared/collections/log-entries';
import { databaseOf } from '@/shared/database';
import { removeFiles } from '@/shared/files/private-files';
import { belongsTo } from '@/shared/owner';
import { changeApplication, pageOf } from './change';

const KEEP_YEARS = 2;

/** Every hour: a rejected application and everything that came with it, two years after the decision (M14). The log keeps only its number. */
export async function removeRejected(payload: Payload) {
  const before = new Date();
  before.setFullYear(before.getFullYear() - KEEP_YEARS);
  const { docs } = await payload.find({
    collection: 'applications', where: { and: [{ state: { equals: 'rejected' } }, { decidedAt: { less_than: before.toISOString() } }] }, pagination: false, depth: 0, select: {},
  });
  for (const { id } of docs) {
    await removeFiles(payload, { application: id }); // storage first: what could not be removed there is tried again next hour
    await changeApplication(payload, id, undefined, async ({ req }) => {
      await (await databaseOf(payload, req)).execute(sql`
        DELETE FROM sent_messages WHERE (split_part(cause, ':', 1) IN ('applicationReceived', 'missingInformation', 'rejected') AND split_part(cause, ':', 2) = ${String(id)})
          OR (split_part(cause, ':', 1) IN ('referenceRequest', 'newReference') AND split_part(cause, ':', 2) IN (SELECT id::text FROM application_references WHERE application_id = ${id}))`);
      await payload.delete({ collection: 'application-references', where: { application: { equals: id } }, req });
      await payload.delete({ collection: 'identity-records', where: belongsTo({ application: id }), req });
      await payload.delete({ collection: 'tasks', where: { link: { equals: pageOf(id) } }, req });
      await payload.delete({ collection: 'applications', id, req });
      await log(req, { action: 'deleted', collection: 'applications', record: String(id) });
    });
  }
}
