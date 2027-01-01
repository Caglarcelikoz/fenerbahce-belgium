import { liveStatus, STATUS_FIELDS } from '@/site/card/read';
import { currentMember, payloadClient } from '@/site/member/session';

/** What the open card asks for. Only ever about whoever is signed in. */
export async function GET() {
  const me = await currentMember();
  if (!me) return new Response(null, { status: 401 });
  const member = await (await payloadClient()).findByID({ collection: 'members', id: me.member, depth: 0, select: STATUS_FIELDS });
  return Response.json(liveStatus(member), { headers: { 'cache-control': 'private, no-store' } });
}
