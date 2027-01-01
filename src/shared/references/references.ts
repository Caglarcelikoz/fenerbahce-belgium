import { randomUUID } from 'node:crypto';
import { sql } from '@payloadcms/db-postgres';
import { createLocalReq, type Payload, type PayloadRequest, type TypedUser } from 'payload';
import type { Application, ApplicationReference } from '@/payload-types';
import { type Problem, readReference } from '@/shared/applications/read';
import { log, type LogAction } from '@/shared/collections/log-entries';
import { databaseOf } from '@/shared/database';
import { env } from '@/shared/env';
import { type Language, MAIN } from '@/shared/languages/languages';
import { storedDay, today } from '@/shared/members/periods';
import { together } from '@/shared/members/register';
import { queueMessage } from '@/shared/messages/send';
import { fingerprint, newToken } from '@/shared/secrets';
import { fullName, isApplicant, match, mayVouch, type Person, PERSON_FIELDS } from './match';

/** How long someone has to answer. */
export const LINK_DAYS = 14;
const ANSWER_WITHIN_DAYS = 7;

const idOf = (value: number | { id: number } | null | undefined) => (typeof value === 'object' && value ? value.id : value) ?? null;

/** All of one application, the two that count first. */
export const allReferences = async (payload: Payload, application: number, req?: PayloadRequest) =>
  (await payload.find({ collection: 'application-references', where: { application: { equals: application } }, sort: ['position', 'id'], pagination: false, depth: 0, req })).docs
    .toSorted((a, b) => Number(!!a.replacedAt) - Number(!!b.replacedAt));

export const allPeople = async (payload: Payload, req?: PayloadRequest): Promise<Person[]> =>
  (await payload.find({ collection: 'members', pagination: false, depth: 0, select: PERSON_FIELDS, req })).docs;

/** Whom a reference could be, given the other one and whoever was linked before. */
export function matchOf(reference: ApplicationReference, all: ApplicationReference[], application: Application, people: Person[]) {
  const other = all.find(({ id, replacedAt }) => !replacedAt && id !== reference.id);
  return match(reference, people, { applicant: application, taken: idOf(other?.member), earlier: all.flatMap(({ replacedAt, member }) => (replacedAt && idOf(member)) || []) });
}

type Change = { req: PayloadRequest; application: Application; all: ApplicationReference[] };

/** Everything about the references of one application happens one at a time, so the same member can never end up in both places. */
async function change<Result>(payload: Payload, applicationId: number, by: TypedUser | undefined, work: (change: Change) => Promise<Result>) {
  const req = await createLocalReq({ user: by, context: { logAs: false } }, payload); // one log entry with a meaning, written below
  return together(req, async () => {
    await (await databaseOf(payload, req)).execute(sql`SELECT id FROM applications WHERE id = ${applicationId} FOR UPDATE`);
    const application = await payload.findByID({ collection: 'applications', id: applicationId, depth: 0, req });
    return work({ req, application, all: await allReferences(payload, applicationId, req) });
  });
}

const save = (payload: Payload, req: PayloadRequest, id: number, data: Partial<ApplicationReference>) => payload.update({ collection: 'application-references', id, data, depth: 0, req });

const note = (req: PayloadRequest, application: number, action: LogAction) => log(req, { action, collection: 'applications', record: String(application) });

const NO_LINK = { link: null, linkExpiresAt: null };

function newLink(language: Language) {
  const token = newToken();
  return { address: new URL(`/${language}/referans/${token}`, env.siteUrl).href, stored: { link: fingerprint('reference', token), linkExpiresAt: new Date(Date.now() + LINK_DAYS * 86_400_000).toISOString() } };
}

/** What is still in line holds a link that no longer works. */
const withdraw = async (payload: Payload, req: PayloadRequest, id: number) =>
  (await databaseOf(payload, req)).execute(sql`DELETE FROM sent_messages WHERE (cause LIKE ${`referenceRequest:${id}:%`} OR cause LIKE ${`newReference:${id}:%`}) AND status <> 'sent'`);

/** To the address in the register, never to what the applicant typed (R3). */
async function ask(payload: Payload, { req, application }: Change, reference: ApplicationReference, member: Person, linkedBy: number | null) {
  const language = member.language ?? MAIN;
  const { address, stored } = newLink(language);
  await withdraw(payload, req, reference.id);
  await save(payload, req, reference.id, { member: member.id, state: 'asked', linkedBy, confirmedBy: null, answeredAt: null, ...stored });
  await queueMessage(payload, {
    message: 'referenceRequest', cause: `${reference.id}:${randomUUID()}`, req,
    to: { name: fullName(member), email: member.email, phone: member.phone, language, member: member.id },
    values: { ad: member.firstName, aday: fullName(application), baglanti: address },
  });
}

/** Links and asks whoever is certain. The others wait for the board. */
async function linkCertain(payload: Payload, { req, application }: Change) {
  const people = await allPeople(payload, req);
  for (const { id } of (await allReferences(payload, application.id, req)).filter(({ replacedAt, state }) => !replacedAt && state === 'open')) {
    const all = await allReferences(payload, application.id, req); // again, because the one before may have been linked just now
    const reference = all.find((found) => found.id === id)!;
    const { sure } = matchOf(reference, all, application, people);
    if (sure) await ask(payload, { req, application, all }, reference, sure, null);
  }
}

type Given = { name: string; email: string | null; phone: string | null };

/** For a new application, inside the change that saves it. */
export async function addReferences(payload: Payload, req: PayloadRequest, application: Application, references: Given[]) {
  for (const [i, reference] of references.entries()) await payload.create({ collection: 'application-references', data: { application: application.id, position: i + 1, state: 'open', ...reference }, req });
  await linkCertain(payload, { req, application, all: [] });
}

const addTask = (payload: Payload, req: PayloadRequest, application: number, title: string) =>
  payload.create({ collection: 'tasks', data: { title, link: `/basvurular/${application}`, dueOn: storedDay(new Date(Date.parse(today()) + ANSWER_WITHIN_DAYS * 86_400_000).toISOString().slice(0, 10)), done: false }, req });

// What someone with a link does.

async function behind(payload: Payload, token: string, state: 'asked' | 'asked-other') {
  const { docs: [found] } = await payload.find({
    collection: 'application-references', depth: 0, limit: 1,
    where: { and: [{ link: { equals: fingerprint('reference', token) } }, { state: { equals: state } }, { linkExpiresAt: { greater_than: new Date().toISOString() } }] },
  });
  return found;
}

/** Runs `work` only when the link still counts once it is our turn, so it works a single time. */
async function withLink<Result>(payload: Payload, token: string, state: 'asked' | 'asked-other', work: (change: Change, reference: ApplicationReference) => Promise<Result>) {
  const found = await behind(payload, token, state);
  if (!found) return null;
  return change(payload, idOf(found.application)!, undefined, async (current) => {
    const reference = current.all.find(({ id, link, replacedAt }) => id === found.id && link === found.link && !replacedAt);
    return reference ? work(current, reference) : null;
  });
}

/** What the page of a link shows. Looking uses nothing up, so a mail scanner does no harm. */
export async function lookAt(payload: Payload, token: string) {
  const reference = (await behind(payload, token, 'asked')) ?? (await behind(payload, token, 'asked-other'));
  if (!reference) return null;
  const application = await payload.findByID({ collection: 'applications', id: idOf(reference.application)!, depth: 0 });
  return reference.state === 'asked' ? ({ asks: 'know', person: fullName(application) } as const) : ({ asks: 'other', firstName: application.firstName, person: reference.name } as const);
}

/** The member says whether they know the applicant. A "no" goes to the board, never to the applicant. */
export const answer = (payload: Payload, token: string, knows: boolean) =>
  withLink(payload, token, 'asked', async ({ req, application }, reference) => {
    await save(payload, req, reference.id, { state: knows ? 'confirmed' : 'denied', answeredAt: new Date().toISOString(), ...NO_LINK });
    if (!knows) await addTask(payload, req, application.id, 'Bir referans adayı tanımadığını söyledi');
    return true;
  });

/** The applicant names someone else. The answer says nothing about whether that person was found (R4). */
export const nameOther = (payload: Payload, token: string, typed: { name: string; contact: string }) =>
  withLink<{ problems: { name?: Problem; contact?: Problem } } | { done: true }>(payload, token, 'asked-other', async (current, old) => {
    const { req, application, all } = current;
    const { reference, problems } = readReference(typed, application);
    const other = all.find(({ id, replacedAt }) => !replacedAt && id !== old.id);
    if (!problems.contact && other && ((reference.email && reference.email === other.email) || (reference.phone && reference.phone === other.phone))) problems.contact = 'same';
    if (problems.name || problems.contact) return { problems };
    await save(payload, req, old.id, { replacedAt: new Date().toISOString(), ...NO_LINK });
    const { id } = await payload.create({ collection: 'application-references', data: { application: application.id, position: old.position, state: 'open', ...reference }, req });
    await linkCertain(payload, current);
    const added = (await allReferences(payload, application.id, req)).find((found) => found.id === id);
    if (added?.state === 'open') await addTask(payload, req, application.id, 'Adayın yazdığı yeni referansı eşleştir');
    return { done: true };
  });

// What a Board User does. Each gives back what is wrong, or nothing.

const GONE = 'Bu referansın durumu bu arada değişti.';

/** `work` gets a reference that still counts and is not confirmed yet. */
async function boardChange(payload: Payload, id: number, by: TypedUser, action: LogAction, work: (change: Change, reference: ApplicationReference) => Promise<string | undefined>, confirmed = false) {
  const found = await payload.findByID({ collection: 'application-references', id, depth: 0, disableErrors: true });
  if (!found) return GONE;
  return change(payload, idOf(found.application)!, by, async (current) => {
    const reference = current.all.find((one) => one.id === id && !one.replacedAt);
    if (!reference || (reference.state === 'confirmed') !== confirmed) return GONE;
    const problem = await work(current, reference);
    if (!problem) await note(current.req, current.application.id, action);
    return problem;
  });
}

/** The board says which member was meant. Only someone from the list it saw. */
export const choose = (payload: Payload, id: number, memberId: number, by: TypedUser) =>
  boardChange(payload, id, by, 'reference-linked', async (current, reference) => {
    if (reference.state !== 'open') return GONE;
    const member = matchOf(reference, current.all, current.application, await allPeople(payload, current.req)).candidates.find((candidate) => candidate.id === memberId);
    if (!member) return 'Bu üye artık seçilemez.';
    await ask(payload, current, reference, member, by.id as number);
  });

const person = async (payload: Payload, req: PayloadRequest, id: number | null): Promise<Person | null> =>
  id ? await payload.findByID({ collection: 'members', id, depth: 0, select: PERSON_FIELDS, disableErrors: true, req }) : null;

export const askAgain = (payload: Payload, id: number, by: TypedUser) =>
  boardChange(payload, id, by, 'reference-asked-again', async (current, reference) => {
    if (reference.state !== 'asked' && reference.state !== 'denied') return GONE;
    const member = await person(payload, current.req, idOf(reference.member));
    if (!member || !mayVouch(member)) return 'Bu üyenin üyeliği artık aktif değil.';
    await ask(payload, current, reference, member, idOf(reference.linkedBy));
  });

/** Whether the board can accept this person although the register does not know them (R9). Not the applicant, and not one person twice. */
export const mayAccept = (reference: ApplicationReference, why: ReturnType<typeof match>['why']) =>
  (reference.state === 'open' || (reference.state === 'asked-other' && !reference.member)) && why !== 'same' && why !== 'self';

/** After a call, or for a member without email (R5). Also for someone who could not be found in the register (R9): then no member is linked. */
export const confirmByHand = (payload: Payload, id: number, by: TypedUser) =>
  boardChange(payload, id, by, 'reference-confirmed', async ({ req, all, application }, reference) => {
    if (reference.state !== 'asked' && !mayAccept(reference, matchOf(reference, all, application, await allPeople(payload, req)).why)) return 'Bu referans kabul edilemez.';
    await withdraw(payload, req, id);
    await save(payload, req, id, { state: 'confirmed', confirmedBy: by.id as number, answeredAt: new Date().toISOString(), ...NO_LINK });
  });

export const askForOther = (payload: Payload, id: number, by: TypedUser) =>
  boardChange(payload, id, by, 'reference-other', async ({ req, application }) => {
    const { address, stored } = newLink(application.language);
    await withdraw(payload, req, id);
    await save(payload, req, id, { state: 'asked-other', ...stored });
    await queueMessage(payload, {
      message: 'newReference', cause: `${id}:${randomUUID()}`, req,
      to: { name: fullName(application), email: application.email, phone: application.phone, language: application.language }, values: { ad: application.firstName, baglanti: address },
    });
  });

/** Whether this Board User could take the place of this reference (R7). They can be only one of the two (R8). */
export function mayTakeOver(reference: ApplicationReference, all: ApplicationReference[], application: Application, me: Person | null): me is Person {
  const other = all.find(({ id, replacedAt }) => !replacedAt && id !== reference.id);
  return !!me && !reference.replacedAt && reference.state !== 'confirmed' && mayVouch(me) && !isApplicant(me, application) && idOf(other?.member) !== me.id;
}

type Before = { state: ApplicationReference['state']; member: number | null; linkedBy: number | null; answeredAt: string | null };

export const takeOver = (payload: Payload, id: number, by: TypedUser) =>
  boardChange(payload, id, by, 'reference-taken', async ({ req, application, all }, reference) => {
    const me = await person(payload, req, by.collection === 'board-users' ? idOf(by.member) : null);
    if (!mayTakeOver(reference, all, application, me)) return 'Bu başvuruda bu referansın yerine geçemezsin.';
    const before: Before = { state: reference.state, member: idOf(reference.member), linkedBy: idOf(reference.linkedBy), answeredAt: reference.answeredAt ?? null };
    await withdraw(payload, req, id);
    await save(payload, req, id, { state: 'confirmed', member: me.id, takenOverBy: by.id as number, linkedBy: null, answeredAt: new Date().toISOString(), before, ...NO_LINK });
  });

/** Undoes `takeOver`, or the acceptance of someone without a member record. FB-14 refuses this once the application has an approval. A question that was withdrawn is asked again. */
export const giveBack = (payload: Payload, id: number, by: TypedUser) =>
  boardChange(payload, id, by, 'reference-returned', async (current, reference) => {
    const { req, all } = current;
    if (!reference.takenOverBy && !reference.member) return void (await save(payload, req, id, { state: 'open', confirmedBy: null, answeredAt: null }));
    if (!reference.takenOverBy) return GONE;
    const before = reference.before as Before;
    const free = before.member !== idOf(all.find((other) => !other.replacedAt && other.id !== id)?.member);
    const member = free ? await person(payload, req, before.member) : null;
    const denied = before.state === 'denied' && !!member;
    await save(payload, req, id, { takenOverBy: null, before: null, state: denied ? 'denied' : 'open', member: denied ? member.id : null, linkedBy: denied ? before.linkedBy : null, answeredAt: denied ? before.answeredAt : null });
    if (before.state === 'asked' && member && mayVouch(member)) await ask(payload, current, reference, member, before.linkedBy);
  }, true);
