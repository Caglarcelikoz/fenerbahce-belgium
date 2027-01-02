import { createLocalReq } from 'payload';
import { EXPORT_FIELDS, sheetsOf } from '@/portal/export/workbook';
import { allPayments, feeYears } from '@/portal/payments/rows';
import { payloadClient, requireLevel } from '@/portal/session';
import { log } from '@/shared/collections/log-entries';
import { writeWorkbook } from '@/shared/excel/write';
import { today } from '@/shared/members/periods';

/** The register and the money in one file, so only for who may see both. Personal data leaves the portal here, so the log says who took it. */
export async function GET() {
  const user = await requireLevel('payments', 'view');
  await requireLevel('members', 'view');
  const payload = await payloadClient();
  const all = { pagination: false, depth: 0, user, overrideAccess: false } as const;
  const [{ docs: members }, payments, fees, { docs: sponsors }, { docs: contributions }] = await Promise.all([
    payload.find({ collection: 'members', select: EXPORT_FIELDS, ...all }), allPayments(user), feeYears(),
    payload.find({ collection: 'sponsors', select: { name: true }, pagination: false, depth: 0 }), payload.find({ collection: 'sponsor-contributions', sort: ['-year', 'id'], ...all }),
  ]);
  const file = writeWorkbook(sheetsOf({ members, payments, fees, sponsors, contributions }));
  await log(await createLocalReq({ user }, payload), { action: 'exported', details: `Excel: ${members.length} üye, ${payments.length} ödeme` });
  return new Response(new Uint8Array(file), {
    headers: { 'content-type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'content-disposition': `attachment; filename="fenerbahce-belcika-${today()}.xlsx"`, 'cache-control': 'no-store' },
  });
}
