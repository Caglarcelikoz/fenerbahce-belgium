import { createHmac, randomUUID } from 'node:crypto';
import { createLocalReq, type Payload, type PayloadRequest, type TypedUser } from 'payload';
import type { ActivationLink, Member } from '@/payload-types';
import { type Asked, readMissing } from '@/shared/applications/missing';
import type { Problems } from '@/shared/applications/read';
import { log } from '@/shared/collections/log-entries';
import { env } from '@/shared/env';
import { fileOf, giveFile, removeOthers, storeFile } from '@/shared/files/private-files';
import { type Language, MAIN } from '@/shared/languages/languages';
import { HOME_COUNTRY } from '@/shared/members/places';
import { storedDay, today } from '@/shared/members/periods';
import { alone, together } from '@/shared/members/register';
import { sendToMember } from '@/shared/messages/send';
import { fingerprint, newCode, newToken, tidy } from '@/shared/secrets';
import { addressPrint, codePrint, open } from './sign-in';
import { accountOf, addressStep, saveCode, spendCode, takeAddressAttempt } from './store';

// An existing member opens the account with a personal link from the board (S6). Looking at the link changes nothing;
// it is used up when the account is open. Before that the member proves an email address with a code.

export const LINK_DAYS = 60;

const tokenOf = (member: number, nonce: string) => createHmac('sha256', env.payloadSecret).update(`activation-link:${member}:${nonce}`).digest('base64url');
const idOf = (member: number | Member) => (typeof member === 'number' ? member : member.id);

/** Children have no account (F5). Whoever never paid gets one through the application. */
export const mayGetLink = (member: Pick<Member, 'memberNumber' | 'deactivatedOn' | 'accountStatus' | 'feeType'>) =>
  !!member.memberNumber && !member.deactivatedOn && member.accountStatus !== 'active' && member.feeType !== 'child';

export const isOver = ({ expiresAt }: Pick<ActivationLink, 'expiresAt'>, now = new Date()) => new Date(expiresAt) <= now;

export const addressOfLink = ({ member, nonce }: Pick<ActivationLink, 'member' | 'nonce'>, language?: Language | null) => new URL(`/${language ?? MAIN}/hesap/${tokenOf(idOf(member), nonce)}`, env.siteUrl).href;

export const linksOf = async (payload: Payload, members?: number[]) =>
  new Map((await payload.find({ collection: 'activation-links', where: members ? { member: { in: members } } : {}, pagination: false, depth: 0 })).docs.map((link) => [idOf(link.member), link]));

/** Makes a link for everyone in the list who may have one. A link that still works stays, unless `anew`: then the old one stops at once. */
export async function makeLinks(payload: Payload, members: number[], by: TypedUser, anew = false) {
  const req = await createLocalReq({ user: by, context: { logAs: false } }, payload);
  return together(req, async () => {
    await alone(payload, req);
    const present = await payload.find({ collection: 'activation-links', where: { member: { in: members } }, pagination: false, depth: 0, req });
    const links = new Map(present.docs.map((link) => [idOf(link.member), link]));
    const { docs } = await payload.find({ collection: 'members', where: { id: { in: members } }, pagination: false, depth: 0, req });
    let made = 0;
    for (const member of docs.filter(mayGetLink)) {
      const old = links.get(member.id);
      if (old && !anew && !isOver(old)) continue;
      if (old) await payload.delete({ collection: 'activation-links', id: old.id, req });
      const nonce = randomUUID();
      await payload.create({ collection: 'activation-links', data: { member: member.id, nonce, link: fingerprint('activation', tokenOf(member.id, nonce)), expiresAt: new Date(Date.now() + LINK_DAYS * 86_400_000).toISOString() }, req });
      if (member.accountStatus !== 'code-issued') await payload.update({ collection: 'members', id: member.id, data: { accountStatus: 'code-issued' }, req });
      await log(req, { action: 'account-link-made', collection: 'members', record: String(member.id) });
      made++;
    }
    return made;
  });
}

export async function withdrawLink(payload: Payload, member: number, by: TypedUser) {
  const req = await createLocalReq({ user: by, context: { logAs: false } }, payload);
  await together(req, async () => {
    await alone(payload, req);
    const { docs } = await payload.delete({ collection: 'activation-links', where: { member: { equals: member } }, req });
    if (!docs.length) return;
    await payload.update({ collection: 'members', id: member, data: { accountStatus: 'none' }, req });
    await log(req, { action: 'account-link-withdrawn', collection: 'members', record: String(member) });
  });
}

export const linkSent = (payload: Payload, member: number) => payload.update({ collection: 'activation-links', where: { member: { equals: member } }, data: { sentAt: new Date().toISOString() } });

/** Whose link this is. Nothing for one that is used, withdrawn, too old or made up. */
export async function memberBehind(payload: Payload, token: string, req?: PayloadRequest) {
  const { docs: [link] } = await payload.find({ collection: 'activation-links', where: { and: [{ link: { equals: fingerprint('activation', token) } }, { expiresAt: { greater_than: new Date().toISOString() } }] }, limit: 1, depth: 0, req });
  const member = link && (await payload.findByID({ collection: 'members', id: idOf(link.member), depth: 0, disableErrors: true, req }));
  return member && mayGetLink(member) ? { member, link } : null;
}

const browserPrint = (browser: string) => fingerprint('browser', browser);
export const stepOf = async (payload: Payload, member: number, browser: string | undefined) => (browser ? addressStep(payload, browserPrint(browser), member) : undefined);

/** Step 1. `send` is for after the answer. */
export async function askAddress(payload: Payload, token: string, { email, language, source }: { email: string; language: Language; source: string }) {
  const found = await memberBehind(payload, token);
  if (!found) return { ok: false, reason: 'expired' } as const;
  const [browser, code, { id, firstName }] = [newToken(), newCode(), found.member];
  const owner = browserPrint(browser);
  const saved = await saveCode(payload, { member: id, address: addressPrint(email), source: fingerprint('source', source), newEmail: email, browser: owner, code: codePrint(owner, code), link: fingerprint('member-link', newToken()) });
  if (!saved) return { ok: false, reason: 'too-many' } as const;
  return { ok: true, browser, send: () => sendToMember(payload, 'activationCode', { to: email, language, values: { ad: firstName, kod: code } }) } as const;
}

/** Step 2. Another account with this address is named only to whoever reads its mail. */
export async function proveAddress(payload: Payload, token: string, browser: string | undefined, typed: string) {
  const found = await memberBehind(payload, token);
  if (!found || !browser) return 'expired';
  const owner = browserPrint(browser);
  const attempt = await takeAddressAttempt(payload, owner, found.member.id);
  if (!attempt) return 'expired';
  if (codePrint(owner, tidy(typed)) !== attempt.code) return 'wrong';
  const step = await addressStep(payload, owner, found.member.id);
  const other = step && (await accountOf(payload, step.email));
  if (other && other.id !== found.member.id) return 'taken';
  return (await spendCode(payload, attempt.id)) ? 'done' : 'expired';
}

/** What we do not have yet. An address is asked as a whole. */
export function lacking(member: Member, hasPortrait: boolean): Asked[] {
  const { birthDate, gender, phone, country, address, postalCode, city, province } = member;
  const whole = country && address && postalCode && city && (country !== HOME_COUNTRY || province);
  return [!birthDate && 'birthDate', !gender && 'gender', !phone && 'phone', !whole && 'address', !hasPortrait && 'portrait', 'privacy'].filter((name): name is Asked => !!name);
}

type Filled = { typed: (name: string) => string; portrait?: Buffer; language: Language; device: string };
export type Opened = { token: string | undefined } | { problems: Problems } | 'expired' | 'taken';

/** Step 3: everything or nothing. Only fills what was missing, so the link can never change what the board checked. */
export async function openAccount(payload: Payload, token: string, browser: string | undefined, { typed, portrait, language, device }: Filled): Promise<Opened> {
  const found = await memberBehind(payload, token);
  const step = found && (await stepOf(payload, found.member.id, browser));
  if (!found || !step?.proven) return 'expired';
  const { id } = found.member;
  const asked = lacking(found.member, !!(await fileOf(payload, { member: id }, 'portrait')));
  const { problems, data } = readMissing(typed, asked, { ...found.member, country: typed('country') || (found.member.country ?? '') } as Parameters<typeof readMissing>[2], today());
  if (asked.includes('portrait') && !portrait) problems.portrait = 'required';
  if (Object.keys(problems).length) return { problems };
  const file = asked.includes('portrait') ? await storeFile(payload, 'portrait', portrait!) : undefined;
  if (file === null) return { problems: { portrait: 'photo' } };

  const req = await createLocalReq({ context: { logAs: false } }, payload);
  const result = await together(req, async () => {
    await alone(payload, req);
    if (!(await memberBehind(payload, token, req))) return 'expired';
    const other = await accountOf(payload, step.email, req);
    if (other && other.id !== id) return 'taken';
    await payload.delete({ collection: 'activation-links', where: { member: { equals: id } }, req });
    const now = new Date().toISOString();
    await payload.update({
      collection: 'members', id, req,
      data: {
        ...(data as Partial<Member>), ...(data.birthDate && { birthDate: storedDay(data.birthDate) }), email: step.email, language: found.member.language ?? language,
        accountStatus: 'active', accountActivatedAt: now, privacyAcceptedAt: now,
      },
    });
    if (file) await giveFile(payload, file, { member: id }, req);
    await log(req, { action: 'account-opened', collection: 'members', record: String(id), details: ['email', ...Object.keys(data), ...(file ? ['portrait'] : [])].join(',') });
    return 'done';
  });
  if (result !== 'done') return result;
  if (file) await removeOthers(payload, { member: id }, 'portrait', file);
  return { token: await open(payload, id, device) };
}
