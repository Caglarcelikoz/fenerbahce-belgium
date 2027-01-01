import { randomUUID } from 'node:crypto';
import { sql } from '@payloadcms/db-postgres';
import type { Payload, PayloadRequest, TypedUser } from 'payload';
import type { Application, Member } from '@/payload-types';
import { log, type LogAction } from '@/shared/collections/log-entries';
import { databaseOf, readAll } from '@/shared/database';
import { env } from '@/shared/env';
import { fileOf, giveFile, passFile, removeFiles, removeOthers, storeFile } from '@/shared/files/private-files';
import type { NumberKind } from '@/shared/identity/numbers';
import { passNumbers, saveNumber } from '@/shared/identity/records';
import { accountOf } from '@/shared/member-access/store';
import type { FeeType } from '@/shared/members/labels';
import { similarName } from '@/shared/members/names';
import { storedDay, today } from '@/shared/members/periods';
import type { Province } from '@/shared/members/places';
import { alone } from '@/shared/members/register';
import { dayInBelgium, memberStatus } from '@/shared/members/status';
import { queueMessage } from '@/shared/messages/send';
import { money } from '@/shared/payments/money';
import { payLink } from '@/shared/payments/pay-link';
import { feeOn, type PaidFeeType } from '@/shared/payments/rules';
import { toPay } from '@/shared/payments/to-pay';
import { fullName, hasContact, isApplicant, type Person } from '@/shared/references/match';
import { allPeople, allReferences, closeLinks, LINK_DAYS } from '@/shared/references/references';
import { fingerprint, newToken } from '@/shared/secrets';
import { addTask, changeApplication, closeTasks } from './change';
import { askedOf, type Missing, readMissing } from './missing';
import { ageOn, feeFor, type Problems } from './read';

/** What someone of the board looks at before the approval. */
export const CHECKS = { identity: 'Kimlik: ad ve doğum tarihi fotokopiyle aynı', portrait: 'Fotoğraf üye kartı için uygun', data: 'Bilgiler tam ve doğru' } as const;
export type Check = keyof typeof CHECKS;
export const isCheck = (name: string): name is Check => Object.hasOwn(CHECKS, name);
export type Ticks = Partial<Record<Check, { by: number; at: string }>>;

/** The answer to a Board User, and nothing of the change is kept. */
export class Refused extends Error {}

const DECIDED = 'Bu başvuru hakkında zaten karar verildi.';
const idOf = (value: number | { id: number } | null | undefined) => (typeof value === 'object' && value ? value.id : value) ?? null;
const ticksOf = ({ checks }: Pick<Application, 'checks'>) => (checks ?? {}) as Ticks;

/** Who in the register could be this person (M11). Never decided by itself: the board says so. */
export const perhapsSame = (application: Application, people: Person[]) =>
  people.filter((person) => {
    const day = person.birthDate && dayInBelgium(person.birthDate);
    const born = !!day && day === dayInBelgium(application.birthDate);
    return isApplicant(person, application) || (hasContact(person, application) && born) || (similarName(fullName(person), fullName(application)) && (!day || born));
  });

/** Where an application stands, and what still has to happen before the approval. */
export async function standing(payload: Payload, application: Application, req?: PayloadRequest) {
  const [references, people, portrait, { approvals: asked }] = await readAll(
    req, () => allReferences(payload, application.id, req), () => allPeople(payload, req), () => fileOf(payload, { application: application.id }, 'portrait', req), () => payload.findGlobal({ slug: 'application-form', depth: 0, req }),
  );
  const confirmed = references.filter(({ replacedAt, state }) => !replacedAt && state === 'confirmed').length;
  const same = perhapsSame(application, people);
  const chosen = same.find(({ id }) => id === idOf(application.sameAs)) ?? null;
  const ticks = ticksOf(application);
  const open = Object.keys(CHECKS).filter((check) => !ticks[check as Check]).length;
  const todo = [
    confirmed < 2 && `${2 - confirmed} referans onayı eksik.`,
    !portrait && 'Fotoğraf yok.',
    open > 0 && `${open} kontrol eksik.`,
    same.length > 0 && !chosen && !application.isNew && 'Kayıtlı bir üyeye benziyor. Aynı kişi olup olmadığını seç.',
    chosen && chosen.feeType !== 'child' && memberStatus(chosen) === 'active' && 'Bu kişi zaten aktif üye. Başvuruyu reddet.',
    chosen && memberStatus(chosen) === 'deactivated' && 'Bu kişi üyelikten çıkarılmış. Kabul edilecekse önce üye sayfasında üyeliğe geri al.',
  ].filter((line): line is string => !!line);
  return { confirmed, same, chosen, ticks, todo, approvals: application.approvals ?? [], needed: Math.max(asked ?? 1, 1) };
}

/** The fee that fits this person now: the lowest one, unless they paid as board or business before. The approver can choose another one. */
export async function suggestedFee(payload: Payload, application: Application, before: Person | null): Promise<PaidFeeType> {
  if (application.feeType) return application.feeType as PaidFeeType;
  if (before?.feeType === 'board' || before?.feeType === 'business') return before.feeType;
  const { docs: years } = await payload.find({ collection: 'fees', pagination: false, depth: 0 });
  const fee = (type: FeeType) => feeOn(years, type, today());
  return feeFor({ standard: fee('standard'), women: fee('women'), youth: fee('youth') }, { age: ageOn(dayInBelgium(application.birthDate), today()), gender: application.gender })?.type ?? 'standard';
}

type Change = { req: PayloadRequest; application: Application };
const save = (payload: Payload, { req, application }: Change, data: Partial<Application>) => payload.update({ collection: 'applications', id: application.id, data, depth: 0, req });
const note = (req: PayloadRequest, { id }: Application, action: LogAction, details?: string) => log(req, { action, collection: 'applications', record: String(id), details });
const NOTHING_ASKED = { missing: null, missingLink: null, missingUntil: null };

const change = <Result>(payload: Payload, id: number, by: TypedUser | undefined, work: (change: Change) => Promise<Result>) =>
  changeApplication(payload, id, by, async (current) => {
    if (current.application.state !== 'open') throw new Refused(DECIDED);
    return work(current);
  });

const beforeApproval = ({ application }: Change) => {
  if (application.approvals?.length) throw new Refused('Başvuruya onay verildi, bu artık değiştirilemez.');
};

export const tick = (payload: Payload, id: number, check: Check, on: boolean, by: TypedUser) =>
  change(payload, id, by, async (current) => {
    const { [check]: old, ...others } = ticksOf(current.application);
    if (!!old === on) return;
    beforeApproval(current);
    await save(payload, current, { checks: on ? { ...others, [check]: { by: by.id as number, at: new Date().toISOString() } } : others });
    await note(current.req, current.application, on ? 'application-checked' : 'application-unchecked', check);
  });

/** Whether this is someone from the register, or someone new. */
export const sayWho = (payload: Payload, id: number, who: number | 'new' | null, by: TypedUser) =>
  change(payload, id, by, async (current) => {
    beforeApproval(current);
    if (typeof who === 'number' && !perhapsSame(current.application, await allPeople(payload, current.req)).some((person) => person.id === who)) throw new Refused('Bu üye artık seçilemez.');
    await save(payload, current, { sameAs: typeof who === 'number' ? who : null, isNew: who === 'new' });
    await note(current.req, current.application, 'application-matched');
  });

/** What has to be looked at again when this comes in new. */
const AGAIN: Record<Missing, Check[]> = { portrait: ['portrait'], copy: ['identity'], number: ['identity'], name: ['identity', 'data'], birthDate: ['identity', 'data'], phone: ['data'], email: ['data'], address: ['data'], occupation: ['data'] };

const dropQuestion = async (payload: Payload, { req, application }: Change) =>
  (await databaseOf(payload, req)).execute(sql`DELETE FROM sent_messages WHERE cause LIKE ${`missingInformation:${application.id}:%`} AND status <> 'sent'`);

/** Sends the applicant a link to complete only this. An earlier link stops working, and approvals that were given no longer count. */
export const askFor = (payload: Payload, id: number, missing: Missing[], by: TypedUser) =>
  change(payload, id, by, async (current) => {
    const { req, application } = current;
    const token = newToken();
    const again = missing.flatMap((name) => AGAIN[name]);
    const checks = Object.fromEntries(Object.entries(ticksOf(application)).filter(([check]) => !again.includes(check as Check)));
    await dropQuestion(payload, current);
    await save(payload, current, { missing, missingLink: fingerprint('missing', token), missingUntil: new Date(Date.now() + LINK_DAYS * 86_400_000).toISOString(), checks, approvals: [] });
    await queueMessage(payload, {
      message: 'missingInformation', cause: `${id}:${randomUUID()}`, req,
      to: { name: fullName(application), email: application.email, phone: application.phone, language: application.language },
      values: { ad: application.firstName, baglanti: new URL(`/${application.language}/eksik/${token}`, env.siteUrl).href },
    });
    await note(req, application, 'application-asked');
  });

/** What the page of that link shows. Looking uses nothing up. */
export async function askedBehind(payload: Payload, token: string) {
  const { docs: [found] } = await payload.find({
    collection: 'applications', depth: 0, limit: 1,
    where: { and: [{ missingLink: { equals: fingerprint('missing', token) } }, { state: { equals: 'open' } }, { missingUntil: { greater_than: new Date().toISOString() } }] },
  });
  return found as Application | undefined;
}

type Given = { typed: (name: string) => string; portrait?: Buffer; copy?: Buffer };

/** The applicant completes it. Null when the link no longer counts. All of it is saved, or nothing. */
export async function complete(payload: Payload, token: string, { typed, ...files }: Given): Promise<{ done: true } | { problems: Problems } | null> {
  const found = await askedBehind(payload, token);
  if (!found) return null;
  const asked = askedOf(found);
  const { problems, data, numbers } = readMissing(typed, asked, found, today());
  const kinds = [['portrait', 'portrait', 'photo'], ['copy', 'identity', 'copy']] as const;
  for (const [name] of kinds) if (asked.includes(name) && !files[name]) problems[name] = 'required';
  if (Object.keys(problems).length) return { problems };

  const stored: { id: number; kind: 'portrait' | 'identity' }[] = [];
  for (const [name, kind, wrong] of kinds) {
    if (!asked.includes(name)) continue;
    const id = await storeFile(payload, kind, files[name]!);
    if (!id) return { problems: { [name]: wrong } };
    stored.push({ id, kind });
  }
  const owner = { application: found.id };
  const done = await changeApplication(payload, found.id, undefined, async (current) => {
    const { req, application } = current;
    if (application.state !== 'open' || application.missingLink !== found.missingLink) return null;
    const { birthDate, province, country, ...rest } = data;
    await save(payload, current, {
      ...rest, ...NOTHING_ASKED, ...(birthDate && { birthDate: storedDay(birthDate) }), ...(country && { country: country as 'BE', province: province as Province | null }),
      ...((asked.includes('name') || asked.includes('birthDate')) && { sameAs: null, isNew: false }),
    });
    for (const { id } of stored) await giveFile(payload, id, owner, req);
    for (const { kind, number } of numbers) await saveNumber(payload, req, owner, kind as NumberKind, number);
    await addTask(payload, req, application.id, 'Aday eksik bilgileri tamamladı, başvuruyu incele');
    await note(req, application, 'application-completed');
    return { done: true } as const;
  });
  if (done) for (const { id, kind } of stored) await removeOthers(payload, owner, kind, id);
  return done;
}

/** After the decision nothing waits any more: no task, no link. */
async function close(payload: Payload, current: Change) {
  await closeTasks(payload, current.req, current.application.id);
  await closeLinks(payload, current.req, current.application.id);
  await dropQuestion(payload, current);
}

/** The copy only served the check (M5). When the storage does not answer, the hourly job does it. */
const forgetCopy = (payload: Payload, id: number) => removeFiles(payload, { application: id }, 'identity').catch((error) => payload.logger.error(error));

/** One approval is enough (M6), unless the rule in the CMS asks for more. The same person never counts twice. Gives back whether it was the last one. */
export async function approve(payload: Payload, id: number, feeType: PaidFeeType, by: TypedUser) {
  const result = await change(payload, id, by, async (current) => {
    const { req, application } = current;
    await alone(payload, req); // so two applications of one person cannot both make a new member
    const { todo, approvals, needed, chosen } = await standing(payload, application, req);
    if (todo.length) throw new Refused(todo.join(' '));
    const mine = approvals.some((approval) => idOf(approval.by) === by.id);
    if (mine && approvals.length < needed) throw new Refused('Sen zaten onayladın. Başka bir yönetici de onaylamalı.');
    const all = mine ? approvals : [...approvals, { by: by.id as number, at: new Date().toISOString() }];
    await note(req, application, 'application-approved');
    if (all.length < needed) {
      await save(payload, current, { approvals: all, feeType });
      return { left: needed - all.length };
    }
    const member = await becomeMember(payload, current, feeType, chosen);
    await close(payload, current);
    await save(payload, current, { ...NOTHING_ASKED, approvals: all, feeType, state: 'approved', member: member.id, decidedBy: by.id as number, decidedAt: new Date().toISOString() });
    await sendPayment(payload, req, application, member);
    return { left: 0, member: member.id, portrait: await passFile(payload, { application: id }, { member: member.id }, 'portrait', req) };
  });
  if (result.member) {
    await forgetCopy(payload, id);
    if (result.portrait) await removeOthers(payload, { member: result.member }, 'portrait', result.portrait);
  }
  return result;
}

/** A new member, or the record of someone who was one before, who keeps the Member Number (M11). Either way they can sign in with this address. */
async function becomeMember(payload: Payload, { req, application }: Change, feeType: PaidFeeType, chosen: Person | null) {
  const { firstName, lastName, birthDate, gender, phone, email, country, province, address, postalCode, city, language, occupation, congressNumber } = application;
  const account = await accountOf(payload, email, req);
  if (account && account.id !== chosen?.id) throw new Refused('Bu e-posta adresi başka bir üyenin hesabında. Her hesabın kendi adresi olmalı. Adaydan başka bir e-posta iste.');
  const before = chosen && (await payload.findByID({ collection: 'members', id: chosen.id, depth: 0, req }));
  const data = {
    firstName, lastName, birthDate, gender, phone, email, country, province, address, postalCode, city, language, occupation, feeType,
    ...(congressNumber && { congressMember: true, congressNumber }),
    ...(before?.accountStatus !== 'active' && { accountStatus: 'active' as const, accountActivatedAt: new Date().toISOString() }),
  };
  const member: Member = before ? await payload.update({ collection: 'members', id: before.id, data, depth: 0, req }) : await payload.create({ collection: 'members', data: { ...data, accountStatus: 'active' }, depth: 0, req });
  await passNumbers(payload, req, { application: application.id }, { member: member.id });
  await log(req, { action: before ? 'changed' : 'created', collection: 'members', record: String(member.id) });
  if (before?.accountStatus === 'active' && before.email && before.email.toLowerCase() !== email) {
    await queueMessage(payload, { message: 'emailChanged', cause: `${member.id}:${randomUUID()}`, req, to: { name: fullName(before), email: before.email, language: before.language, member: member.id }, values: { ad: before.firstName } });
  }
  return member;
}

/** Once per application. Without an amount or a bank account it would be of no use, so then nobody is approved. */
async function sendPayment(payload: Payload, req: PayloadRequest, application: Application, member: Member) {
  const fee = await toPay(payload, member.id, req);
  if (fee?.state !== 'pay') throw new Refused('Önce aidat tutarını ve banka hesabını gir, yoksa üye nasıl ödeyeceğini bilemez.');
  await queueMessage(payload, {
    message: 'approved', cause: String(application.id), req,
    to: { name: fullName(member), email: member.email, phone: member.phone, language: member.language, member: member.id },
    values: { ad: member.firstName, tutar: money(fee.transfer.amount, application.language), kod: fee.transfer.reference, baglanti: payLink(member.id, member.language) },
  });
}

/** The applicant hears that it was refused, never why. */
export async function reject(payload: Payload, id: number, reason: string, by: TypedUser) {
  await change(payload, id, by, async (current) => {
    const { req, application } = current;
    await close(payload, current);
    await save(payload, current, { ...NOTHING_ASKED, state: 'rejected', rejectionReason: reason, decidedBy: by.id as number, decidedAt: new Date().toISOString() });
    await queueMessage(payload, {
      message: 'rejected', cause: String(id), req,
      to: { name: fullName(application), email: application.email, phone: application.phone, language: application.language }, values: { ad: application.firstName },
    });
    await note(req, application, 'application-rejected');
  });
  await forgetCopy(payload, id);
}
