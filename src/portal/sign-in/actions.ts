'use server';

import { refresh } from 'next/cache';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { after } from 'next/server';
import { ValidationError } from 'payload';
import { portalOnly } from '@/portal/portal-only';
import { currentBoardUser, payloadClient, requireBoardUser } from '@/portal/session';
import { SESSION_SECONDS } from '@/shared/collections/board-users';
import { env } from '@/shared/env';
import { changeEmail, forgotPassword, invite, makeRecoveryCodes, PASSWORD_LENGTH, resetPassword, setPassword } from './accounts';
import { checkCode, checkPassword } from './sign-in';

// Every function here can be called by anyone who knows its address, so each one checks for itself.

export type FormState = { error?: string; done?: string; codes?: string[]; email?: string };

const BROWSER_COOKIE = 'giris';
const cookie = { httpOnly: true, secure: env.portalUrl.startsWith('https:') };
const text = (form: FormData, name: string) => {
  const value = form.get(name);
  return typeof value === 'string' ? value.trim() : '';
};
/** Only ever back to the CMS, never to an outside address. */
const nextPage = (form: FormData) => (/^\/cms(?:[/?]|$)/.test(text(form, 'devam')) ? text(form, 'devam') : '/');
const looksLikeEmail = (email: string) => email.length < 255 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

export async function passwordStep(_: FormState, form: FormData): Promise<FormState> {
  await portalOnly();
  const email = text(form, 'email');
  const password = form.get('password');
  if (!email || typeof password !== 'string' || !password || password.length > 500) return { email, error: 'E-posta ve parolanı yaz.' };

  const result = await checkPassword(await payloadClient(), email, password);
  if (!result.ok) {
    return {
      email,
      error: result.reason === 'too-many'
        ? 'Bugün çok fazla kod istendi. Yarın tekrar dene veya bir yöneticiye sor.'
        : 'E-posta veya parola hatalı. Beş yanlış denemeden sonra hesap 15 dakika kapanır.',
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

// FB-03 limits what follows to administrators. Until then every Board User may do it.

const emailProblem = (error: unknown): FormState => {
  if (error instanceof ValidationError) return { error: 'Bu e-posta adresi geçersiz veya zaten kullanılıyor.' };
  throw error;
};

export async function inviteStep(_: FormState, form: FormData): Promise<FormState> {
  await portalOnly();
  const user = await requireBoardUser();
  const [name, email] = [text(form, 'name'), text(form, 'email')];
  if (!name || name.length > 100 || !looksLikeEmail(email)) return { error: 'Ad soyad ve geçerli bir e-posta adresi yaz.' };
  try {
    await invite(await payloadClient(), { name, email }, user.id);
  } catch (error) {
    return emailProblem(error);
  }
  refresh();
  return { done: `${name} davet edildi.` };
}

export async function resetPasswordStep(_: FormState, form: FormData): Promise<FormState> {
  await portalOnly();
  const user = await requireBoardUser();
  const id = Number(text(form, 'id'));
  if (!Number.isInteger(id) || id < 1) return { error: 'Kullanıcı bulunamadı.' };
  await resetPassword(await payloadClient(), id, user.id);
  if (id === user.id) redirect('/giris');
  refresh();
  return { done: 'Oturumları kapatıldı ve yeni bir bağlantı gönderildi.' };
}

export async function changeEmailStep(_: FormState, form: FormData): Promise<FormState> {
  await portalOnly();
  const user = await requireBoardUser();
  const [id, email] = [Number(text(form, 'id')), text(form, 'email')];
  if (!Number.isInteger(id) || id < 1 || !looksLikeEmail(email)) return { error: 'Geçerli bir e-posta adresi yaz.' };
  try {
    await changeEmail(await payloadClient(), id, email, user.id);
  } catch (error) {
    return emailProblem(error);
  }
  if (id === user.id) redirect('/giris');
  refresh();
  return { done: 'E-posta değiştirildi ve oturumları kapatıldı.' };
}

export async function recoveryCodesStep(): Promise<FormState> {
  await portalOnly();
  const user = await requireBoardUser();
  return { done: 'Yeni kurtarma kodların hazır. Eskileri artık çalışmaz.', codes: await makeRecoveryCodes(await payloadClient(), user.id) };
}
