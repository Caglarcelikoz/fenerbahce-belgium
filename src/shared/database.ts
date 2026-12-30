import type { Payload, PayloadRequest } from 'payload';

/** For SQL of our own. Inside a change it joins the transaction of that change. */
export async function databaseOf(payload: Payload, req?: PayloadRequest) {
  const change = await req?.transactionID;
  return ((change && payload.db.sessions?.[change]?.db) || payload.db.drizzle) as typeof payload.db.drizzle;
}
