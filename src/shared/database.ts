import type { Payload, PayloadRequest } from 'payload';

/** For SQL of our own. Inside a change it joins the transaction of that change. */
export async function databaseOf(payload: Payload, req?: PayloadRequest) {
  const change = await req?.transactionID;
  return ((change && payload.db.sessions?.[change]?.db) || payload.db.drizzle) as typeof payload.db.drizzle;
}

/** At the same time, which is faster. Inside a change one after the other, because that uses a single connection. */
export async function readAll<Results extends unknown[]>(req: PayloadRequest | undefined, ...reads: { [K in keyof Results]: () => Promise<Results[K]> }): Promise<Results> {
  if (!req) return (await Promise.all(reads.map((read) => read()))) as Results;
  const results: unknown[] = [];
  for (const read of reads) results.push(await read());
  return results as Results;
}
