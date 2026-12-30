import { randomUUID } from 'node:crypto';
import { appendFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import type { PayloadEmailAdapter } from 'payload';

export type Mail = { to: string; subject: string; text: string; html?: string; /** The same key never sends twice. */ key: string };

const FROM = { name: 'Belçika Fenerbahçeliler Derneği', address: 'bestuur@fenerbahcebelgium.be' };

export class MailError extends Error {
  /** `again`: seconds until another attempt makes sense. Undefined when it never will. */
  constructor(message: string, readonly again?: number) {
    super(message);
  }
}

/** Online without a key nothing can leave; messages wait. */
export const mailConnected = () => !process.env.VERCEL || !!process.env.RESEND_API_KEY;

/** Only online does anything really leave. On a builder's computer it lands in the terminal and in `.mail`. */
export const deliver = (mail: Mail) => (process.env.VERCEL ? resend(mail) : keepHere(mail));

async function keepHere({ to, subject, text }: Mail) {
  // An address to see what happens when sending fails.
  if (to === 'hata@example.com') throw new MailError('Bu adres yok (deneme).');
  const file = path.join(process.cwd(), '.mail', process.env.LOCAL_MAIL_FILE ?? 'messages.jsonl');
  await mkdir(path.dirname(file), { recursive: true });
  await appendFile(file, `${JSON.stringify({ to, subject, text })}\n`);
  console.log(`\n--- Mail to ${to}: ${subject}\n${text}\n---\n`);
}

async function resend({ key, ...mail }: Mail) {
  if (!process.env.RESEND_API_KEY) throw new MailError('E-posta servisi henüz bağlı değil.', 3600);
  let response: Response;
  try {
    response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'content-type': 'application/json', 'idempotency-key': key },
      body: JSON.stringify({ from: `${FROM.name} <${FROM.address}>`, ...mail }),
      signal: AbortSignal.timeout(15_000),
    });
  } catch {
    throw new MailError('E-posta servisine ulaşılamadı.', 1800);
  }
  if (response.ok) return;
  const { name = '' } = (await response.json().catch(() => ({}))) as { name?: string };
  // The answer can repeat the address, so only its code is kept.
  const what = `E-posta servisi kabul etmedi (${response.status} ${name}).`;
  if (response.status === 429) throw new MailError(what, Number(response.headers.get('retry-after')) || 1);
  // Wrong for this message for good. A wrong key or domain is ours to repair, so those wait.
  const final = [400, 422].includes(response.status) || name === 'invalid_idempotent_request';
  throw new MailError(what, final ? undefined : 1800);
}

/** Payload wants one of its own. Our messages do not go through it. */
export const payloadMail: PayloadEmailAdapter = () => ({
  name: 'own',
  defaultFromAddress: FROM.address,
  defaultFromName: FROM.name,
  sendEmail: ({ to, subject, text }) => deliver({ to: String(to), subject: subject ?? '', text: String(text ?? ''), key: randomUUID() }),
});
