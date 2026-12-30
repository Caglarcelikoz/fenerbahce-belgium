import { APIError, createLocalReq, type Payload, type TypedUser } from 'payload';
import { log, type LogAction } from '@/shared/collections/log-entries';
import { env } from '@/shared/env';
import { sendToBoardUser } from '@/shared/messages/send';
import type { Role } from '@/shared/roles/roles';
import { fingerprint, newRecoveryCode, newToken, tidy } from './secrets';
import { endAccess } from './store';

const HOUR = 60 * 60 * 1000;
export const PASSWORD_LENGTH = 10;

/** `by` is empty when someone does it from the command line or without being signed in. */
export const logUser = async (payload: Payload, action: LogAction, about: number, by?: TypedUser, details?: string) =>
  log(await createLocalReq({ user: by }, payload), { action, about, details });

/** For what someone does without being signed in. */
const self = (payload: Payload, id: number) => payload.findByID({ collection: 'board-users', id, depth: 0 }).then((user) => ({ ...user, collection: 'board-users' as const }));

async function sendLink(payload: Payload, email: string, hours: number, message: 'boardInvitation' | 'boardPassword') {
  const token = await payload.forgotPassword({ collection: 'board-users', data: { email }, disableEmail: true, expiration: hours * HOUR });
  if (!token) return;
  await sendToBoardUser(payload, message, email, { baglanti: String(new URL(`/parola/${token}`, env.portalUrl)), sure: hours > 24 ? `${hours / 24} gün` : `${hours} saat` });
}

const sendInvitation = (payload: Payload, email: string) => sendLink(payload, email, 7 * 24, 'boardInvitation');

export async function invite(payload: Payload, data: { name: string; email: string; role: Role }, by?: TypedUser) {
  const user = await payload.create({ collection: 'board-users', data: { ...data, password: newToken() } });
  await logUser(payload, 'invited', user.id, by);
  await sendInvitation(payload, user.email);
}

/** Invites the first administrator, or again when that mail got lost. False once anyone has chosen a password: from then on the portal does it. */
export async function inviteFirst(payload: Payload, { name, email }: { name: string; email: string }) {
  if ((await payload.count({ collection: 'board-users', where: { passwordSetAt: { exists: true } } })).totalDocs) return false;
  const known = await payload.count({ collection: 'board-users', where: { email: { equals: email.toLowerCase() } } });
  await (known.totalDocs ? sendInvitation(payload, email) : invite(payload, { name, email, role: 'administrator' }));
  return true;
}

/** Asked for by the person. Says nothing about whether the address is known. */
export async function forgotPassword(payload: Payload, email: string) {
  const { docs: [user] } = await payload.find({ collection: 'board-users', where: { email: { equals: email.toLowerCase() } }, limit: 1, depth: 0 });
  if (!user || user.blockedAt) return;
  await sendLink(payload, email, 1, 'boardPassword');
}

/** Done by an administrator: the old password stops working at once. */
export async function resetPassword(payload: Payload, userId: number, by: TypedUser) {
  const user = await payload.update({ collection: 'board-users', id: userId, data: { password: newToken() } });
  await endAccess(payload, userId);
  await logUser(payload, 'password-reset', userId, by);
  if (user.blockedAt) return;
  if (user.passwordSetAt) await sendLink(payload, user.email, 24, 'boardPassword');
  else await sendInvitation(payload, user.email);
}

export async function changeEmail(payload: Payload, userId: number, email: string, by: TypedUser) {
  await payload.update({ collection: 'board-users', id: userId, data: { email } });
  await endAccess(payload, userId);
  await logUser(payload, 'email-changed', userId, by);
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
  const user = await self(payload, userId);
  await payload.update({ collection: 'board-users', id: userId, data: { passwordSetAt: new Date().toISOString() } });
  await logUser(payload, 'password-set', userId, user);
  return { recoveryCodes: user.passwordSetAt ? [] : await makeRecoveryCodes(payload, user) };
}

export async function makeRecoveryCodes(payload: Payload, user: TypedUser & { id: number }) {
  const codes = Array.from({ length: 8 }, newRecoveryCode);
  await payload.delete({ collection: 'recovery-codes', where: { user: { equals: user.id } } });
  for (const code of codes) await payload.create({ collection: 'recovery-codes', data: { user: user.id, code: fingerprint('recovery', tidy(code)) } });
  await logUser(payload, 'recovery-codes-made', user.id, user);
  return codes;
}
