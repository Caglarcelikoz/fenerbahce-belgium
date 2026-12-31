import { openFile } from '@/portal/private/open';
import { payloadClient, requireLevel } from '@/portal/session';

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  await requireLevel('members', 'view');
  return openFile(await payloadClient(), (await params).id, 'portrait');
}
