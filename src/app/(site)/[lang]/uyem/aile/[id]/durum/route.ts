import { isParentOf } from '@/shared/family/family';
import { liveStatus, STATUS_FIELDS } from '@/site/card/read';
import { currentMember, payloadClient } from '@/site/member/session';

/** What the open card of a child asks for. Only for a parent. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const [me, { id }] = [await currentMember(), await params];
  if (!me) return new Response(null, { status: 401 });
  const [payload, child] = [await payloadClient(), /^[1-9]\d{0,8}$/.test(id) ? Number(id) : 0];
  if (!child || !(await isParentOf(payload, me.member, child))) return new Response(null, { status: 404 });
  return Response.json(liveStatus(await payload.findByID({ collection: 'members', id: child, depth: 0, select: STATUS_FIELDS })), { headers: { 'cache-control': 'private, no-store' } });
}
