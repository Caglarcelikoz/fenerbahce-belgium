'use server';

import { refresh } from 'next/cache';
import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { after } from 'next/server';
import { env } from '@/shared/env';
import { MAX_BYTES } from '@/shared/files/uploads';
import { looksLikeEmail, text } from '@/shared/form-data';
import { isLanguage, type Language, MAIN } from '@/shared/languages/languages';
import { MailError } from '@/shared/mail';
import { askAddress, openAccount, proveAddress } from '@/shared/member-access/activation';
import { MEMBER_COOKIE, memberCookie } from '@/shared/member-access/cookie';
import { deviceName } from '@/shared/member-access/device';
import type { Answer } from '@/site/member/actions';
import { payloadClient, siteOnly, sourceOf } from '@/site/member/session';
import type { Completed } from '@/site/missing/actions';
import { STEP_COOKIE, STEP_DAYS } from './cookie';

// Every function here can be called by anyone who knows its address. The personal link is what gives access.

const linkOf = (form: FormData) => text(form, 'link').slice(0, 100);
const browser = async () => (await cookies()).get(STEP_COOKIE)?.value;
const languageOf = (form: FormData): Language => {
  const code = text(form, 'lang');
  return isLanguage(code) ? code : MAIN;
};

export async function addressStep(_: Answer, form: FormData): Promise<Answer> {
  await siteOnly();
  const email = text(form, 'email').toLowerCase();
  if (!looksLikeEmail(email)) return { error: 'email', email };
  const result = await askAddress(await payloadClient(), linkOf(form), { email, language: languageOf(form), source: await sourceOf() });
  if (!result.ok) return { error: result.reason, email };
  after(async () => {
    try {
      await result.send();
    } catch (error) {
      if (!(error instanceof MailError)) throw error; // the address stays out of the error report
      console.error(`A code to open an account could not be sent: ${error.message}`);
    }
  });
  (await cookies()).set(STEP_COOKIE, result.browser, { httpOnly: true, secure: env.siteUrl.startsWith('https:'), sameSite: 'lax', path: '/', maxAge: STEP_DAYS * 86_400 });
  refresh();
  return {};
}

export async function proveStep(_: Answer, form: FormData): Promise<Answer> {
  await siteOnly();
  const result = await proveAddress(await payloadClient(), linkOf(form), await browser(), text(form, 'code').slice(0, 40));
  if (result !== 'done') return { error: result };
  refresh();
  return {};
}

export async function otherAddress() {
  await siteOnly();
  (await cookies()).delete(STEP_COOKIE);
  refresh();
}

export async function openStep(form: FormData): Promise<Completed> {
  await siteOnly();
  const file = form.get('portrait');
  const sent = file instanceof File && file.size ? file : null;
  if (sent && sent.size > MAX_BYTES) return { problems: { portrait: 'large' } };
  const language = languageOf(form);
  const result = await openAccount(await payloadClient(), linkOf(form), await browser(), {
    typed: (name) => text(form, name), portrait: sent ? Buffer.from(await sent.arrayBuffer()) : undefined, language, device: deviceName((await headers()).get('user-agent')),
  });
  if (result === 'expired') return { expired: true };
  if (result === 'taken') return { taken: true };
  if ('problems' in result) return result;
  const jar = await cookies();
  jar.delete(STEP_COOKIE);
  if (result.token) jar.set(MEMBER_COOKIE, result.token, memberCookie(env.siteUrl));
  redirect(`/${language}/uyem`);
}
