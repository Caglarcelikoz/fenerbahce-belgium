import { randomBytes } from 'node:crypto';
import { sql } from '@payloadcms/db-postgres';
import { createLocalReq, type Payload, type TypedUser } from 'payload';
import { databaseOf } from '@/shared/database';
import { env } from '@/shared/env';

/** 128 random bits: nobody can guess one. */
const newCardCode = () => randomBytes(16).toString('base64url');

/** What the QR code of a Digital Member Card holds: a link and nothing else, so it never has to change (ADR 0006). */
export const cardLink = (code: string) => new URL(`/k/${code}`, env.siteUrl).href;

/** The code of a member, made the first time someone needs it. Paying, renewing or lapsing leaves it alone. */
export async function cardCodeOf(payload: Payload, member: number) {
  const db = await databaseOf(payload);
  const read = async (query: ReturnType<typeof sql>) => (await db.execute(query)).rows[0]?.card_code as string | null | undefined;
  return (await read(sql`SELECT card_code FROM members WHERE id = ${member}`))
    ?? (await read(sql`UPDATE members SET card_code = coalesce(card_code, ${newCardCode()}) WHERE id = ${member} RETURNING card_code`))!;
}

/** For a lost or copied card. The old code is gone, so it stops at once. */
export async function renewCard(payload: Payload, member: number, by: TypedUser) {
  const req = await createLocalReq({ user: by, context: { logAs: 'card-renewed' } }, payload);
  await payload.update({ collection: 'members', id: member, data: { cardCode: newCardCode() }, req });
}
