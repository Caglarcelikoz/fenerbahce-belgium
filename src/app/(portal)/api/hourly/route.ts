import { payloadClient } from '@/portal/session';
import { same } from '@/shared/gate';
import { sendWaiting } from '@/shared/messages/send';

export const maxDuration = 300;

/** Called every hour by Vercel (`crons` in vercel.json): sends what could not be sent before. */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || !same(request.headers.get('authorization') ?? '', `Bearer ${secret}`)) return new Response('Not Found', { status: 404 });
  await sendWaiting(await payloadClient());
  return new Response(null, { status: 204 });
}
