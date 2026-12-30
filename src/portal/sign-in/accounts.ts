import { APIError, createLocalReq, type Payload } from 'payload';
import { env } from '@/shared/env';
import { fingerprint, newRecoveryCode, newToken, tidy } from './secrets';
import { endAccess } from './store';

const HOUR = 60 * 60 * 1000;
export const PASSWORD_LENGTH = 10;

/** `by` is empty when someone does it from the command line or without being signed in. */
const log = (payload: Payload, action: 'invited' | 'password-reset' | 'password-set' | 'email-changed' | 'recovery-codes-made', about: number, by?: number) =>
  payload.create({ collection: 'log-entries', data: { action, about, by } });

async function sendLink(payload: Payload, email: string, { hours, subject, intro }: { hours: number; subject: string; intro: string }) {
  const token = await payload.forgotPassword({ collection: 'board-users', data: { email }, disableEmail: true, expiration: hours * HOUR });
  if (!token) return;
  const valid = hours > 24 ? `${hours / 24} gün` : `${hours} saat`;
  await payload.sendEmail({
    to: email,
    subject,
    text: `${intro}\n\n${new URL(`/parola/${token}`, env.portalUrl)}\n\nBağlantı ${valid} geçerlidir ve bir kez kullanılabilir.`,
  });
}

const sendInvitation = (payload: Payload, email: string) =>
  sendLink(payload, email, { hours: 7 * 24, subject: 'Yönetim paneline davet edildin', intro: 'Belçika Fenerbahçeliler Derneği yönetim paneline davet edildin. Parolanı buradan belirle:' });

export async function invite(payload: Payload, data: { name: string; email: string }, by?: number) {
  const user = await payload.create({ collection: 'board-users', data: { ...data, password: newToken() } });
  await log(payload, 'invited', user.id, by);
  await sendInvitation(payload, user.email);
}

/** Asked for by the person. Says nothing about whether the address is known. */
export async function forgotPassword(payload: Payload, email: string) {
  await sendLink(payload, email, { hours: 1, subject: 'Parolanı yenile', intro: 'Yeni parolanı buradan belirle. Bunu sen istemediysen bu mesajı yok say.' });
}

/** Done by an administrator: the old password stops working at once. */
export async function resetPassword(payload: Payload, userId: number, by: number) {
  const user = await payload.update({ collection: 'board-users', id: userId, data: { password: newToken() } });
  await endAccess(payload, userId);
  await log(payload, 'password-reset', userId, by);
  if (user.passwordSetAt) await sendLink(payload, user.email, { hours: 24, subject: 'Parolanı yenile', intro: 'Parolan bir yönetici tarafından sıfırlandı. Yeni parolanı buradan belirle:' });
  else await sendInvitation(payload, user.email);
}

export async function changeEmail(payload: Payload, userId: number, email: string, by: number) {
  await payload.update({ collection: 'board-users', id: userId, data: { email } });
  await endAccess(payload, userId);
  await log(payload, 'email-changed', userId, by);
}

/** Returns recovery codes the first time someone sets a password. Undefined when the link is no longer valid. */
export async function setPassword(payload: Payload, token: string, password: string) {
  const req = await createLocalReq({ context: { settingPassword: true } }, payload);
  let userId: number;
  try {
    const { user } = await payload.resetPassword({ collection: 'board-users', data: { token, password }, overrideAccess: true, req });
    userId = Number(user.id);
  } catch (error) {
    if (error instanceof APIError && error.status === 403) return undefined;
    throw error;
  }
  await endAccess(payload, userId); // also the session Payload just made: signing in still asks for a code
  const { passwordSetAt } = await payload.findByID({ collection: 'board-users', id: userId, depth: 0 });
  await payload.update({ collection: 'board-users', id: userId, data: { passwordSetAt: new Date().toISOString() } });
  await log(payload, 'password-set', userId, userId);
  return { recoveryCodes: passwordSetAt ? [] : await makeRecoveryCodes(payload, userId) };
}

export async function makeRecoveryCodes(payload: Payload, userId: number) {
  const codes = Array.from({ length: 8 }, newRecoveryCode);
  await payload.delete({ collection: 'recovery-codes', where: { user: { equals: userId } } });
  for (const code of codes) await payload.create({ collection: 'recovery-codes', data: { user: userId, code: fingerprint('recovery', tidy(code)) } });
  await log(payload, 'recovery-codes-made', userId, userId);
  return codes;
}
