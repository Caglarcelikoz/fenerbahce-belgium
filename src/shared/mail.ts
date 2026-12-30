import { appendFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import type { PayloadEmailAdapter } from 'payload';

/**
 * Until FB-05 connects Resend, messages stay on this computer: in the terminal and in `.mail`.
 * Online there is nothing to send with yet, so it fails instead of pretending.
 */
export const localMail: PayloadEmailAdapter = () => ({
  name: 'local',
  defaultFromAddress: 'bestuur@fenerbahcebelgium.be',
  defaultFromName: 'BFBD',
  sendEmail: async ({ to, subject, text }) => {
    if (process.env.VERCEL) throw new Error('Email is not connected yet.');
    const file = path.join(process.cwd(), '.mail', process.env.LOCAL_MAIL_FILE ?? 'messages.jsonl');
    await mkdir(path.dirname(file), { recursive: true });
    await appendFile(file, `${JSON.stringify({ to, subject, text })}\n`);
    console.log(`\n--- Mail to ${String(to)}: ${subject}\n${String(text)}\n---\n`);
  },
});
