import { randomUUID } from 'node:crypto';
import { sql } from '@payloadcms/db-postgres';
import type { Payload } from 'payload';
import { SESSION_SECONDS } from '@/shared/collections/board-users';

// Single statements, so two requests at the same moment cannot both use one code or overwrite each other's session.

export const CODE_ATTEMPTS = 5;
/** Unused codes only, so someone who signs in often is never stopped. Together this allows 50 guesses a day out of a million. */
export const UNUSED_CODES_PER_DAY = 10;

const run = async <Row>(payload: Payload, query: ReturnType<typeof sql>) =>
  (await payload.db.drizzle.execute(query)).rows as Row[];

/** False when too many codes were asked for today without using them. */
export async function saveCode(payload: Payload, { userId, browser, code }: { userId: number; browser: string; code: string }) {
  await run(payload, sql`DELETE FROM sign_in_codes WHERE created_at < now() - interval '1 day'`);
  const rows = await run(payload, sql`
    INSERT INTO sign_in_codes (user_id, browser, code, attempts, expires_at)
    SELECT ${userId}, ${browser}, ${code}, 0, now() + interval '10 minutes'
    WHERE (SELECT count(*) FROM sign_in_codes WHERE user_id = ${userId} AND used_at IS NULL) < ${UNUSED_CODES_PER_DAY}
    RETURNING id`);
  return rows.length === 1;
}

/** Counts the attempt first, then hands over what to compare with. */
export async function takeAttempt(payload: Payload, browser: string) {
  const [row] = await run<{ id: number; user_id: number; code: string }>(payload, sql`
    UPDATE sign_in_codes SET attempts = attempts + 1
    WHERE browser = ${browser} AND used_at IS NULL AND expires_at > now() AND attempts < ${CODE_ATTEMPTS}
    RETURNING id, user_id, code`);
  return row && { id: row.id, userId: row.user_id, code: row.code };
}

export async function spendCode(payload: Payload, id: number) {
  return (await run(payload, sql`UPDATE sign_in_codes SET used_at = now() WHERE id = ${id} AND used_at IS NULL RETURNING id`)).length === 1;
}

export const REMEMBERED_DAYS = 14;

export async function rememberBrowser(payload: Payload, userId: number, browser: string) {
  await run(payload, sql`DELETE FROM remembered_browsers WHERE expires_at < now()`);
  await run(payload, sql`INSERT INTO remembered_browsers (user_id, browser, expires_at) VALUES (${userId}, ${browser}, now() + make_interval(days => ${REMEMBERED_DAYS}))`);
}

/** Counts from the last code, not from the last visit. */
export async function isRemembered(payload: Payload, userId: number, browser: string) {
  return (await run(payload, sql`SELECT 1 FROM remembered_browsers WHERE user_id = ${userId} AND browser = ${browser} AND expires_at > now()`)).length === 1;
}

/** Undefined for someone who is blocked. */
export async function addSession(payload: Payload, userId: number) {
  const id = randomUUID();
  await run(payload, sql`DELETE FROM board_users_sessions WHERE _parent_id = ${userId} AND expires_at < now()`);
  const added = await run(payload, sql`
    INSERT INTO board_users_sessions (id, _parent_id, _order, created_at, expires_at)
    SELECT ${id}, ${userId}, coalesce(max(_order), 0) + 1, now(), now() + make_interval(secs => ${SESSION_SECONDS})
    FROM board_users_sessions WHERE _parent_id = ${userId}
    HAVING EXISTS (SELECT 1 FROM board_users WHERE id = ${userId} AND blocked_at IS NULL)
    RETURNING id`);
  if (!added.length) return undefined;
  await run(payload, sql`UPDATE board_users SET login_attempts = 0, lock_until = NULL WHERE id = ${userId}`);
  return id;
}

/** Signs someone out everywhere, forgets their browsers and makes open codes and reset links worthless. */
export async function endAccess(payload: Payload, userId: number) {
  await run(payload, sql`DELETE FROM board_users_sessions WHERE _parent_id = ${userId}`);
  await run(payload, sql`DELETE FROM remembered_browsers WHERE user_id = ${userId}`);
  await run(payload, sql`UPDATE sign_in_codes SET used_at = now() WHERE user_id = ${userId} AND used_at IS NULL`);
  await run(payload, sql`UPDATE board_users SET reset_password_token = NULL, reset_password_expiration = NULL WHERE id = ${userId}`);
}

/** False when nobody would be left who can manage users. One change at a time, so two administrators cannot remove each other. */
export const setRole = (payload: Payload, userId: number, role: string) =>
  keepAdministrator(payload, userId, role === 'administrator', sql`role = ${role}::enum_board_users_role`);

export const block = (payload: Payload, userId: number) => keepAdministrator(payload, userId, false, sql`blocked_at = now()`);

const keepAdministrator = (payload: Payload, userId: number, staysAdministrator: boolean, change: ReturnType<typeof sql>) =>
  payload.db.drizzle.transaction(async (tx) => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext('board-users-administrator'))`);
    const { rows } = await tx.execute(sql`
      UPDATE board_users u SET ${change}, updated_at = now()
      WHERE id = ${userId} AND (
        ${staysAdministrator} OR role <> 'administrator' OR blocked_at IS NOT NULL
        OR EXISTS (SELECT 1 FROM board_users o WHERE o.id <> u.id AND o.role = 'administrator' AND o.blocked_at IS NULL AND o.password_set_at IS NOT NULL)
      ) RETURNING id`);
    return rows.length === 1;
  });
