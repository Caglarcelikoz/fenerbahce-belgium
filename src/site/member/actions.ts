'use server';

import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { after } from 'next/server';
import { env } from '@/shared/env';
import { looksLikeEmail, text } from '@/shared/form-data';
import { isLanguage, type Language, MAIN } from '@/shared/languages/languages';
import { MEMBER_COOKIE, memberCookie } from '@/shared/member-access/cookie';
import { deviceName } from '@/shared/member-access/device';
import { askNewEmail, askToSignIn, confirmNewEmail, signInWithCode, signInWithLink } from '@/shared/member-access/sign-in';
import { CODE_MINUTES, endMemberAccess, endSession } from '@/shared/member-access/store';
import { MailError } from '@/shared/mail';
import { currentMember, payloadClient, requireMember, siteOnly, sourceOf } from './session';

// Every function here can be called by anyone who knows its address, so each one checks for itself.

export type Answer = { error?: 'email' | 'too-many' | 'wrong' | 'expired' | 'taken'; done?: boolean; email?: string };

/** Holds which code this browser asked for. */
const ASKED_COOKIE = 'giris';
const asked = { httpOnly: true, secure: env.siteUrl.startsWith('https:'), sameSite: 'lax', path: '/' } as const;

const languageOf = (form: FormData): Language => {
  const code = text(form, 'lang');
  return isLanguage(code) ? code : MAIN;
};
const device = async () => deviceName((await headers()).get('user-agent'));

/** After the answer, so its speed tells nothing. The address stays out of the error report. */
const later = (send: () => Promise<void>) =>
  after(async () => {
    try {
      await send();
    } catch (error) {
      if (!(error instanceof MailError)) throw error;
      console.error(`A sign-in mail could not be sent: ${error.message}`);
    }
  });

export async function askStep(_: Answer, form: FormData): Promise<Answer> {
  await siteOnly();
  const [email, language] = [text(form, 'email'), languageOf(form)];
  if (!looksLikeEmail(email)) return { error: 'email', email };
  const result = await askToSignIn(await payloadClient(), { email, language, source: await sourceOf() });
  if (!result.ok) return { error: 'too-many', email };
  later(result.send);
  (await cookies()).set(ASKED_COOKIE, result.browser, { ...asked, maxAge: CODE_MINUTES * 60 });
  redirect(`/${language}/giris/kod`);
}

async function welcome(token: string, language: Language): Promise<never> {
  const jar = await cookies();
  jar.delete(ASKED_COOKIE);
  jar.set(MEMBER_COOKIE, token, memberCookie(env.siteUrl));
  redirect(`/${language}/uyem`);
}

export async function codeStep(_: Answer, form: FormData): Promise<Answer> {
  await siteOnly();
  const result = await signInWithCode(await payloadClient(), (await cookies()).get(ASKED_COOKIE)?.value, text(form, 'code').slice(0, 40), await device());
  return result.ok ? welcome(result.token, languageOf(form)) : { error: result.reason };
}

export async function linkStep(_: Answer, form: FormData): Promise<Answer> {
  await siteOnly();
  const token = await signInWithLink(await payloadClient(), text(form, 'link').slice(0, 100), await device());
  return token ? welcome(token, languageOf(form)) : { error: 'expired' };
}

export async function newEmailStep(_: Answer, form: FormData): Promise<Answer> {
  await siteOnly();
  const [email, language, payload] = [text(form, 'email'), languageOf(form), await payloadClient()];
  const { member: id } = await requireMember(language);
  if (!looksLikeEmail(email)) return { error: 'email', email };
  const { firstName } = await payload.findByID({ collection: 'members', id, depth: 0, select: { firstName: true } });
  const result = await askNewEmail(payload, { id, firstName }, { email, language, source: await sourceOf() });
  if (!result.ok) return { error: 'too-many', email };
  later(result.send);
  return { done: true };
}

export async function confirmEmailStep(_: Answer, form: FormData): Promise<Answer> {
  await siteOnly();
  const result = await confirmNewEmail(await payloadClient(), text(form, 'link').slice(0, 100), languageOf(form));
  return result === 'done' ? { done: true } : { error: result };
}

/** Without a number: this device. */
export async function signOut(form: FormData) {
  await siteOnly();
  const [payload, me, language] = [await payloadClient(), await currentMember(), languageOf(form)];
  const id = Number(text(form, 'session')) || me?.id;
  if (me && id) await endSession(payload, me.member, id);
  if (me && id !== me.id) redirect(`/${language}/uyem/bilgi`);
  (await cookies()).delete(MEMBER_COOKIE);
  redirect(`/${language}/giris`);
}

export async function signOutEverywhere(form: FormData) {
  await siteOnly();
  const me = await currentMember();
  if (me) await endMemberAccess(await payloadClient(), me.member);
  (await cookies()).delete(MEMBER_COOKIE);
  redirect(`/${languageOf(form)}/giris`);
}
