import { randomUUID } from 'node:crypto';
import { createLocalReq, type Payload } from 'payload';
import { env } from '@/shared/env';
import type { Language } from '@/shared/languages/languages';
import { together } from '@/shared/members/register';
import { queueMessage, sendToMember } from '@/shared/messages/send';
import { fingerprint, newCode, newToken, tidy } from '@/shared/secrets';
import { accountOf, addSession, linkWorks, saveCode, spendCode, spendLink, takeAttempt } from './store';

export const codePrint = (owner: string, code: string) => fingerprint('member-code', `${owner}:${code}`);
export const addressPrint = (email: string) => fingerprint('address', email.toLowerCase());
const pageLink = (language: Language, path: string) => new URL(`/${language}${path}`, env.siteUrl).href;

type Asked = { email: string; language: Language; source: string };

/**
 * Step 1. Does the same for an address nobody has, so neither the answer nor its speed tells who is a member.
 * `send` is for after the answer. The code counts in this browser; the link works on any device.
 */
export async function askToSignIn(payload: Payload, { email, language, source }: Asked) {
  const found = await accountOf(payload, email);
  const account = found?.removed ? undefined : found;
  const [browser, link, code] = [newToken(), newToken(), newCode()];
  const owner = fingerprint('browser', browser);
  const saved = await saveCode(payload, {
    member: account?.id ?? null, address: addressPrint(email), source: fingerprint('source', source),
    browser: owner, code: codePrint(owner, code), link: fingerprint('member-link', link),
  });
  if (!saved) return { ok: false } as const;
  const send = async () => {
    if (account) await sendToMember(payload, 'signIn', { to: account.email, language, values: { kod: code, baglanti: pageLink(language, `/giris/${link}`) } });
  };
  return { ok: true, browser, send } as const;
}

export async function open(payload: Payload, member: number, device: string) {
  const token = newToken();
  return (await addSession(payload, member, fingerprint('member-session', token), device)) ? token : undefined;
}

/** Step 2, with the code. */
export async function signInWithCode(payload: Payload, browser: string | undefined, typed: string, device: string) {
  const owner = browser && fingerprint('browser', browser);
  const attempt = owner ? await takeAttempt(payload, owner) : undefined;
  if (!owner || !attempt) return { ok: false, reason: 'expired' } as const;
  if (!attempt.member || codePrint(owner, tidy(typed)) !== attempt.code) return { ok: false, reason: 'wrong' } as const;
  const token = (await spendCode(payload, attempt.id)) && (await open(payload, attempt.member, device));
  return token ? ({ ok: true, token } as const) : ({ ok: false, reason: 'expired' } as const);
}

/** Step 2, with the button on the page of the link. */
export async function signInWithLink(payload: Payload, link: string, device: string) {
  const spent = await spendLink(payload, fingerprint('member-link', link), 'sign-in');
  return spent && open(payload, spent.member, device);
}

export const isUsable = (payload: Payload, link: string, purpose: 'sign-in' | 'new-email') => linkWorks(payload, fingerprint('member-link', link), purpose);

/** Whether another account has the address is said only to whoever reads its mail, after the link. */
export async function askNewEmail(payload: Payload, member: { id: number; firstName: string }, { email, language, source }: Asked) {
  const link = newToken();
  const saved = await saveCode(payload, {
    member: member.id, address: addressPrint(email), source: fingerprint('source', source), newEmail: email,
    browser: fingerprint('browser', newToken()), code: codePrint('', newToken()), link: fingerprint('member-link', link),
  });
  if (!saved) return { ok: false } as const;
  const send = () => sendToMember(payload, 'emailConfirm', { to: email, language, values: { ad: member.firstName, baglanti: pageLink(language, `/eposta/${link}`) } });
  return { ok: true, send } as const;
}

/** The person has the new mailbox and pressed the button. The old address hears about it. */
export async function confirmNewEmail(payload: Payload, link: string, language: Language) {
  const req = await createLocalReq({ context: { keepSignedIn: true } }, payload);
  return together(req, async () => {
    const spent = await spendLink(payload, fingerprint('member-link', link), 'new-email', req);
    if (!spent?.newEmail) return 'expired';
    const member = await payload.findByID({ collection: 'members', id: spent.member, depth: 0, req });
    if (member.accountStatus !== 'active' || member.deactivatedOn) return 'expired';
    const other = await accountOf(payload, spent.newEmail, req);
    if (other && other.id !== member.id) return 'taken';
    await payload.update({ collection: 'members', id: member.id, data: { email: spent.newEmail }, req });
    if (member.email && member.email.toLowerCase() !== spent.newEmail.toLowerCase()) {
      await queueMessage(payload, { message: 'emailChanged', cause: `${member.id}:${randomUUID()}`, to: { name: `${member.firstName} ${member.lastName}`, email: member.email, language: member.language ?? language, member: member.id }, values: { ad: member.firstName }, req });
    }
    return 'done';
  });
}
