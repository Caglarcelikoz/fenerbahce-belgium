import { payloadClient } from '@/portal/session';
import { forgetSources } from '@/shared/applications/receive';
import { removeRejected } from '@/shared/applications/retention';
import { takeInClubNews } from '@/shared/club-news/take-in';
import { forgetGuests } from '@/shared/events/registrations';
import { growUp } from '@/shared/family/family';
import { takeInMatches } from '@/shared/matches/take-in';
import { same } from '@/shared/gate';
import { removeExpired } from '@/shared/files/private-files';
import { sendWaiting } from '@/shared/messages/send';
import { remind } from '@/shared/payments/reminders';

export const maxDuration = 300;

/** Called every hour by Vercel (`crons` in vercel.json): makes the reminders, sends what could not be sent before and removes what may not be kept. Once a day it also takes in the headlines of the club, and every few hours the matches. */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || !same(request.headers.get('authorization') ?? '', `Bearer ${secret}`)) return new Response('Not Found', { status: 404 });
  const payload = await payloadClient();
  // One that fails does not stop the other, and is seen in the log of the host.
  const results = await Promise.allSettled([remind(payload).finally(() => sendWaiting(payload)), removeExpired(payload), forgetSources(payload), removeRejected(payload), forgetGuests(payload), growUp(payload), takeInClubNews(payload), takeInMatches(payload)]);
  const failed = results.find((result) => result.status === 'rejected');
  if (failed) throw failed.reason;
  return new Response(null, { status: 204 });
}
