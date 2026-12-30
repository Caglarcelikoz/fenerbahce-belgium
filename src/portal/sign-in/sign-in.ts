import { setTimeout as wait } from 'node:timers/promises';
import { AuthenticationError, getFieldsToSign, jwtSign, LockedAuth, type Payload } from 'payload';
import { SecondStepRequired, SESSION_SECONDS } from '@/shared/collections/board-users';
import { MailError } from '@/shared/mail';
import { sendToBoardUser } from '@/shared/messages/send';
import { logUser } from './accounts';
import { fingerprint, newCode, newToken, tidy } from './secrets';
import { addSession, saveCode, takeAttempt, spendCode, spendRecoveryCode } from './store';

/** Step 1. Payload checks the password and counts wrong ones; our hook stops it before there is a session. */
export async function checkPassword(payload: Payload, email: string, password: string) {
  const start = performance.now();
  try {
    await payload.login({ collection: 'board-users', data: { email, password } });
  } catch (error) {
    if (error instanceof SecondStepRequired) return sendCode(payload, error.userId);
    if (error instanceof AuthenticationError || error instanceof LockedAuth) {
      // One answer, equally slow, for an unknown address, a wrong password and a locked account, so nobody learns who has one.
      await wait(500 - (performance.now() - start));
      return { ok: false, reason: 'wrong' } as const;
    }
    throw error;
  }
  throw new Error('Payload made a session without a second step.');
}

async function sendCode(payload: Payload, userId: number) {
  const { email, blockedAt } = await payload.findByID({ collection: 'board-users', id: userId, depth: 0 });
  if (blockedAt) return { ok: false, reason: 'blocked' } as const;
  const browser = newToken();
  const code = newCode();
  const owner = fingerprint('browser', browser);
  if (!(await saveCode(payload, { userId, browser: owner, code: fingerprint('code', `${owner}:${code}`) }))) {
    return { ok: false, reason: 'too-many' } as const;
  }
  try {
    await sendToBoardUser(payload, 'boardCode', email, { kod: code });
  } catch (error) {
    if (error instanceof MailError) return { ok: false, reason: 'mail' } as const;
    throw error;
  }
  return { ok: true, browser } as const;
}

/** Step 2. The code counts only in the browser that gave the password. */
export async function checkCode(payload: Payload, browser: string | undefined, typed: string) {
  const owner = browser && fingerprint('browser', browser);
  const attempt = owner ? await takeAttempt(payload, owner) : undefined;
  if (!attempt) return { ok: false, reason: 'expired' } as const;

  const { userId } = attempt;
  const entered = tidy(typed);
  const right = fingerprint('code', `${owner}:${entered}`) === attempt.code;
  const recovered = !right && (await spendRecoveryCode(payload, userId, fingerprint('recovery', entered)));
  if (!right && !recovered) return { ok: false, reason: 'wrong' } as const;
  if (!(await spendCode(payload, attempt.id))) return { ok: false, reason: 'expired' } as const;

  const user = await payload.findByID({ collection: 'board-users', id: userId, depth: 0 });
  const sid = await addSession(payload, userId);
  if (!sid) return { ok: false, reason: 'expired' } as const; // blocked a moment ago
  if (recovered) await logUser(payload, 'recovery-code-used', userId, { ...user, collection: 'board-users' });
  const { token } = await jwtSign({
    fieldsToSign: getFieldsToSign({ collectionConfig: payload.collections['board-users'].config, email: user.email, sid, user: { ...user, collection: 'board-users' } }),
    secret: payload.secret,
    tokenExpiration: SESSION_SECONDS,
  });
  return { ok: true, token } as const;
}
