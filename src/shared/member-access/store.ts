import { sql } from '@payloadcms/db-postgres';
import type { Payload, PayloadRequest } from 'payload';
import { databaseOf } from '@/shared/database';
import { SIGNED_IN_DAYS } from './cookie';

// Single statements, so two requests at the same moment cannot both use one code.
// Whatever is secret comes in as a fingerprint.

export const CODE_MINUTES = 15;
export const CODE_ATTEMPTS = 5;
/** Unused codes only. Together this allows 50 guesses a day out of a million. */
export const UNUSED_CODES_PER_DAY = 10;
/** High, because at a meeting many members share one connection. */
export const CODES_PER_SOURCE_PER_HOUR = 200;

const run = async <Row>(payload: Payload, query: ReturnType<typeof sql>, req?: PayloadRequest) =>
  (await (await databaseOf(payload, req)).execute(query)).rows as Row[];

/** Who can sign in: an open account of someone the board did not remove. Lapsed members can, to see how to pay (M10). */
const MAY_SIGN_IN = sql`account_status = 'active' AND deactivated_on IS NULL`;

/** One address belongs to one open account (F7). The database guards this too. */
export const accountOf = async (payload: Payload, email: string, req?: PayloadRequest) =>
  (await run<{ id: number; email: string; removed: boolean }>(payload, sql`SELECT id, email, deactivated_on IS NOT NULL AS removed FROM members WHERE lower(email) = lower(${email}) AND account_status = 'active'`, req))[0];


type NewCode = { member: number | null; address: string; source: string; browser: string; code: string; link: string; newEmail?: string };

/** False when too many codes were asked for. An address nobody has is counted just the same, so the answer tells nothing. */
export async function saveCode(payload: Payload, { member, address, source, browser, code, link, newEmail }: NewCode) {
  await run(payload, sql`DELETE FROM member_codes WHERE created_at < now() - interval '1 day'`);
  const rows = await run(payload, sql`
    INSERT INTO member_codes (member_id, address, source, browser, code, link, new_email, attempts, expires_at)
    SELECT ${member}, ${address}, ${source}, ${browser}, ${code}, ${link}, ${newEmail ?? null}, 0, now() + make_interval(mins => ${CODE_MINUTES})
    WHERE (SELECT count(*) FROM member_codes WHERE address = ${address} AND used_at IS NULL) < ${UNUSED_CODES_PER_DAY}
      AND (SELECT count(*) FROM member_codes WHERE source = ${source} AND created_at > now() - interval '1 hour') < ${CODES_PER_SOURCE_PER_HOUR}
    RETURNING id`);
  return rows.length === 1;
}

const USABLE = sql`used_at IS NULL AND expires_at > now()`;

/** Counts the attempt first, then hands over what to compare with. */
export async function takeAttempt(payload: Payload, browser: string) {
  const [row] = await run<{ id: number; member_id: number | null; code: string }>(payload, sql`
    UPDATE member_codes SET attempts = attempts + 1
    WHERE browser = ${browser} AND new_email IS NULL AND ${USABLE} AND attempts < ${CODE_ATTEMPTS}
    RETURNING id, member_id, code`);
  return row && { id: row.id, member: row.member_id, code: row.code };
}

/** The same for a code that proves a new address on the way to an account. It never signs anyone in. */
export async function takeAddressAttempt(payload: Payload, browser: string, member: number) {
  return (await run<{ id: number; code: string }>(payload, sql`
    UPDATE member_codes SET attempts = attempts + 1
    WHERE browser = ${browser} AND member_id = ${member} AND new_email IS NOT NULL AND ${USABLE} AND attempts < ${CODE_ATTEMPTS}
    RETURNING id, code`))[0];
}

/** How far this browser is with the address of this member. A proven address counts until the row goes, after a day. */
export async function addressStep(payload: Payload, browser: string, member: number, req?: PayloadRequest) {
  const [row] = await run<{ new_email: string; proven: boolean }>(payload, sql`
    SELECT new_email, used_at IS NOT NULL AS proven FROM member_codes
    WHERE browser = ${browser} AND member_id = ${member} AND new_email IS NOT NULL AND created_at > now() - interval '1 day' AND (used_at IS NOT NULL OR (expires_at > now() AND attempts < ${CODE_ATTEMPTS}))`, req);
  return row && { email: row.new_email, proven: row.proven };
}

export async function spendCode(payload: Payload, id: number) {
  return (await run(payload, sql`UPDATE member_codes SET used_at = now() WHERE id = ${id} AND ${USABLE} RETURNING id`)).length === 1;
}

/** Looks only, so a mail scanner that opens the link uses nothing up. */
export async function linkWorks(payload: Payload, link: string, purpose: 'sign-in' | 'new-email') {
  return (await run(payload, sql`SELECT 1 FROM member_codes WHERE link = ${link} AND member_id IS NOT NULL AND (new_email IS NOT NULL) = ${purpose === 'new-email'} AND ${USABLE}`)).length === 1;
}

export async function spendLink(payload: Payload, link: string, purpose: 'sign-in' | 'new-email', req?: PayloadRequest) {
  const [row] = await run<{ member_id: number; new_email: string | null }>(payload, sql`
    UPDATE member_codes SET used_at = now()
    WHERE link = ${link} AND member_id IS NOT NULL AND (new_email IS NOT NULL) = ${purpose === 'new-email'} AND ${USABLE}
    RETURNING member_id, new_email`, req);
  return row && { member: row.member_id, newEmail: row.new_email };
}

/** False for someone who may not sign in, also when that changed a moment ago. */
export async function addSession(payload: Payload, member: number, token: string, device: string) {
  await run(payload, sql`DELETE FROM member_sessions WHERE expires_at < now()`);
  const added = await run(payload, sql`
    INSERT INTO member_sessions (member_id, token, device, last_seen_at, expires_at)
    SELECT id, ${token}, ${device}, now(), now() + make_interval(days => ${SIGNED_IN_DAYS}) FROM members WHERE id = ${member} AND ${MAY_SIGN_IN}
    RETURNING id`);
  if (!added.length) return false;
  await run(payload, sql`UPDATE members SET last_sign_in_at = now() WHERE id = ${member}`);
  return true;
}

/** Whose session this is. A visit makes it last longer again; once an hour is enough to write that down. */
export async function readSession(payload: Payload, token: string) {
  const [row] = await run<{ id: number; member_id: number; stale: boolean }>(payload, sql`
    SELECT s.id, s.member_id, s.last_seen_at < now() - interval '1 hour' AS stale FROM member_sessions s JOIN members m ON m.id = s.member_id
    WHERE s.token = ${token} AND s.expires_at > now() AND m.account_status = 'active' AND m.deactivated_on IS NULL`);
  if (row?.stale) await run(payload, sql`UPDATE member_sessions SET last_seen_at = now(), expires_at = now() + make_interval(days => ${SIGNED_IN_DAYS}) WHERE id = ${row.id}`);
  return row && { id: row.id, member: row.member_id };
}

export const devicesOf = async (payload: Payload, member: number) =>
  (await run<{ id: number; device: string; last_seen_at: string }>(payload, sql`SELECT id, device, last_seen_at FROM member_sessions WHERE member_id = ${member} AND expires_at > now() ORDER BY last_seen_at DESC, id DESC`))
    .map((row) => ({ id: row.id, device: row.device, lastSeen: new Date(row.last_seen_at) }));

/** Only ever one's own. */
export const endSession = (payload: Payload, member: number, id: number) => run(payload, sql`DELETE FROM member_sessions WHERE id = ${id} AND member_id = ${member}`);

/** Signs someone out everywhere and makes open codes and links worthless. */
export async function endMemberAccess(payload: Payload, member: number, req?: PayloadRequest) {
  await run(payload, sql`DELETE FROM member_sessions WHERE member_id = ${member}`, req);
  await run(payload, sql`DELETE FROM member_codes WHERE member_id = ${member}`, req);
}
