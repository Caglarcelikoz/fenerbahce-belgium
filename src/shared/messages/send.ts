import { randomUUID } from 'node:crypto';
import { setTimeout as wait } from 'node:timers/promises';
import { sql } from '@payloadcms/db-postgres';
import { after } from 'next/server';
import type { Payload, PayloadRequest } from 'payload';
import { databaseOf } from '@/shared/database';
import { type Language, MAIN } from '@/shared/languages/languages';
import { deliver, type Mail, mailConnected, MailError } from '@/shared/mail';
import { asHtml } from './layout';
import { type BoardMessage, type DirectMessage, fill, type Message, type QueuedMessage, type Values } from './messages';

const ATTEMPTS = 8; // about one an hour, so all within the 24 hours in which Resend recognises a repeated message

/** The words of a message, filled in. */
export async function write<M extends Message>(payload: Payload, message: M, language: Language, values: Values<M>) {
  const saved = (await payload.findGlobal({ slug: 'messages', locale: language, depth: 0 })) as unknown as Record<string, string>;
  return { subject: fill(saved[`${message}Subject`], values).replace(/\s+/g, ' ').trim(), text: fill(saved[`${message}Text`], values) };
}

/** To a Board User who is waiting for it: at once, ahead of everything else. Holds a code or link, so nothing is kept. */
export async function sendToBoardUser<M extends BoardMessage>(payload: Payload, message: M, to: string, values: Values<M>) {
  await sendNow(payload, message, { to, language: MAIN, values });
}

/** The same for a member. Nothing in the mail service or in our lists says who asked for it. */
export async function sendToMember<M extends DirectMessage>(payload: Payload, message: M, { to, language, values }: { to: string; language: Language; values: Values<M> }) {
  if (await mayReceive(payload, to)) await sendNow(payload, message, { to, language, values });
}

async function sendNow<M extends Message>(payload: Payload, message: M, { to, language, values }: { to: string; language: Language; values: Values<M> }) {
  const { subject, text } = await write(payload, message, language, values);
  const mail: Mail = { to, subject, text, html: asHtml(text, language), key: `now-${randomUUID()}` };
  try {
    await deliver(mail);
  } catch (error) {
    if (!(error instanceof MailError) || error.again === undefined) throw error;
    await wait(1000);
    await deliver(mail);
  }
}

export type Recipient = { name: string; email?: string | null; phone?: string | null; language?: Language | null; member?: number | null };

/**
 * Puts a message in line and sends it right after the current request.
 * `cause` says why, for example `renewed:12:2027-12-31`. A second message for the same cause is ignored, and the answer is false.
 * Give `req` inside a change: then the message exists only when the change does.
 * With `soon: false` the caller sends it, for who makes many at once.
 * Without an email address the text waits for a Board User, who sends it with WhatsApp.
 */
export async function queueMessage<M extends QueuedMessage>(payload: Payload, { message, cause, to, values, req, soon = true }: { message: M; cause: string; to: Recipient; values: Values<M>; req?: PayloadRequest; soon?: boolean }) {
  const language = to.language ?? MAIN;
  const { subject, text } = await write(payload, message, language, values);
  const db = await databaseOf(payload, req);
  const { rows } = await db.execute(sql`
    INSERT INTO sent_messages (cause, message, language, name, email, phone, member_id, status, subject, text, attempts, next_attempt_at)
    VALUES (${`${message}:${cause}`}, ${message}, ${language}, ${to.name}, ${to.email || null}, ${to.phone || null}, ${to.member ?? null},
      ${to.email ? 'waiting' : 'by-hand'}::enum_sent_messages_status, ${subject}, ${text}, 0, now())
    ON CONFLICT (cause) DO NOTHING RETURNING id`);
  if (rows.length && to.email && soon) sendSoon(payload);
  return rows.length === 1;
}

export function sendSoon(payload: Payload) {
  try {
    after(() => sendWaiting(payload));
  } catch {
    // Outside a request, such as in a command. The hourly round sends it.
  }
}

type Row = { id: number; email: string; subject: string; text: string; language: string; attempts: number };

/** Sends what is due, one by one. Several of these can run at once: each message is taken by one of them, for ten minutes. */
export async function sendWaiting(payload: Payload, seconds = 240) {
  if (!mailConnected()) return;
  const db = payload.db.drizzle;
  const end = Date.now() + seconds * 1000;
  while (Date.now() < end) {
    const { rows } = await db.execute(sql`
      UPDATE sent_messages SET attempts = attempts + 1, next_attempt_at = now() + interval '10 minutes'
      WHERE id = (SELECT id FROM sent_messages WHERE status = 'waiting' AND next_attempt_at <= now() ORDER BY next_attempt_at, id LIMIT 1 FOR UPDATE SKIP LOCKED)
      RETURNING id, email, subject, text, language, attempts`);
    const row = rows[0] as Row | undefined;
    if (!row) return;
    try {
      if (!(await mayReceive(payload, row.email))) throw new MailError('Site yayında olmadığı için yalnızca yönetim kullanıcılarına gönderilir.');
      await deliver({ to: row.email, subject: row.subject, text: row.text, html: asHtml(row.text, row.language), key: `message-${row.id}` });
      // The text can hold a personal link, so it goes once it is no longer needed.
      await db.execute(sql`UPDATE sent_messages SET status = 'sent', sent_at = now(), text = '', error = NULL, updated_at = now() WHERE id = ${row.id}`);
    } catch (error) {
      if (!(error instanceof MailError)) throw error;
      const busy = error.again !== undefined && error.again < 60; // too many a second: says nothing about this message
      const failed = error.again === undefined || (!busy && row.attempts >= ATTEMPTS);
      await db.execute(sql`
        UPDATE sent_messages SET status = ${failed ? 'failed' : 'waiting'}::enum_sent_messages_status, error = ${error.message}, updated_at = now(),
          attempts = attempts - ${busy ? 1 : 0}, next_attempt_at = now() + make_interval(secs => ${error.again ?? 0})
        WHERE id = ${row.id}`);
      if (busy) await wait(error.again! * 1000);
    }
  }
}

/** Until launch the site holds invented people. Online their addresses must never get mail. */
export async function mayReceive(payload: Payload, email: string) {
  if (!process.env.VERCEL || process.env.MAIL_OPEN === 'yes') return true;
  return (await payload.count({ collection: 'board-users', where: { email: { equals: email.toLowerCase() } } })).totalDocs > 0;
}
