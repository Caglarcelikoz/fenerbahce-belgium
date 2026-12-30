'use server';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { after } from 'next/server';
import { portalOnly } from '@/portal/portal-only';
import { currentBoardUser, payloadClient, requireBoardUser } from '@/portal/session';
import { SESSION_SECONDS } from '@/shared/collections/board-users';
import { env } from '@/shared/env';
import { forgotPassword, makeRecoveryCodes, PASSWORD_LENGTH, setPassword } from './accounts';
import { looksLikeEmail, text } from '@/portal/form-data';
import { checkCode, checkPassword } from './sign-in';

// Every function here can be called by anyone who knows its address, so each one checks for itself.

export type FormState = { error?: string; done?: string; codes?: string[]; email?: string };

const BROWSER_COOKIE = 'giris';
const cookie = { httpOnly: true, secure: env.portalUrl.startsWith('https:') };
/** Only ever back to the CMS, never to an outside address. */
const nextPage = (form: FormData) => (/^\/cms(?:[/?]|$)/.test(text(form, 'devam')) ? text(form, 'devam') : '/');

export async function passwordStep(_: FormState, form: FormData): Promise<FormState> {
  await portalOnly();
  const email = text(form, 'email');
  const password = form.get('password');
  if (!email || typeof password !== 'string' || !password || password.length > 500) return { email, error: 'E-posta ve parolanı yaz.' };

  const result = await checkPassword(await payloadClient(), email, password);
  if (!result.ok) {
    return {
      email,
      error: {
        blocked: 'Hesabın kapatıldı. Bir yöneticiye sor.',
        'too-many': 'Bugün çok fazla kod istendi. Yarın tekrar dene veya bir yöneticiye sor.',
        mail: 'Kod şu an gönderilemedi. Biraz sonra tekrar dene.',
        wrong: 'E-posta veya parola hatalı. Beş yanlış denemeden sonra hesap 15 dakika kapanır.',
      }[result.reason],
    };
  }
  (await cookies()).set(BROWSER_COOKIE, result.browser, { ...cookie, sameSite: 'strict', path: '/giris', maxAge: 600 });
  const next = nextPage(form);
  redirect(next === '/' ? '/giris/kod' : `/giris/kod?devam=${encodeURIComponent(next)}`);
}

export async function codeStep(_: FormState, form: FormData): Promise<FormState> {
  await portalOnly();
  const jar = await cookies();
  const payload = await payloadClient();
  const result = await checkCode(payload, jar.get(BROWSER_COOKIE)?.value, text(form, 'code').slice(0, 40));
  if (!result.ok) {
    return { error: result.reason === 'wrong' ? 'Kod hatalı. Tekrar dene.' : 'Bu kod artık geçerli değil. Baştan başla ve yeni bir kod al.' };
  }
  jar.set(BROWSER_COOKIE, '', { path: '/giris', maxAge: 0 });
  jar.set(`${payload.config.cookiePrefix}-token`, result.token, { ...cookie, sameSite: 'lax', path: '/', maxAge: SESSION_SECONDS });
  redirect(nextPage(form));
}

export async function signOut() {
  await portalOnly();
  const payload = await payloadClient();
  const user = await currentBoardUser();
  if (user) {
    const { sessions } = await payload.findByID({ collection: 'board-users', id: user.id, depth: 0 });
    await payload.db.updateOne({ collection: 'board-users', id: user.id, data: { sessions: sessions?.filter(({ id }) => id !== user._sid) ?? [] } });
  }
  (await cookies()).set(`${payload.config.cookiePrefix}-token`, '', { path: '/', maxAge: 0 });
  redirect('/giris');
}

export async function forgotStep(_: FormState, form: FormData): Promise<FormState> {
  await portalOnly();
  const email = text(form, 'email');
  if (!looksLikeEmail(email)) return { email, error: 'Geçerli bir e-posta adresi yaz.' };
  const payload = await payloadClient();
  // After the answer, so the time it takes does not tell whether the address is known.
  after(() => forgotPassword(payload, email));
  return { done: 'Bu adres kayıtlıysa bir bağlantı gönderdik. Bağlantı 1 saat geçerlidir.' };
}

export async function setPasswordStep(_: FormState, form: FormData): Promise<FormState> {
  await portalOnly();
  const [password, again] = [form.get('password'), form.get('again')];
  if (typeof password !== 'string' || password.length < PASSWORD_LENGTH || password.length > 500) return { error: `Parola en az ${PASSWORD_LENGTH} karakter olmalı.` };
  if (password !== again) return { error: 'İki parola aynı değil.' };
  const result = await setPassword(await payloadClient(), text(form, 'token'), password);
  if (!result) return { error: 'Bu bağlantı artık geçerli değil. Yeni bir bağlantı iste.' };
  return { done: 'Parolan kaydedildi.', codes: result.recoveryCodes };
}

export async function recoveryCodesStep(): Promise<FormState> {
  await portalOnly();
  const user = await requireBoardUser();
  return { done: 'Yeni kurtarma kodların hazır. Eskileri artık çalışmaz.', codes: await makeRecoveryCodes(await payloadClient(), user) };
}
