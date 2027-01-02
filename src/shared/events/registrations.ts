import { randomBytes } from 'node:crypto';
import { sql } from '@payloadcms/db-postgres';
import { createLocalReq, type Payload, type PayloadRequest, type TypedUser, type Where } from 'payload';
import type { Event, EventRegistration, Member } from '@/payload-types';
import type { LogAction } from '@/shared/collections/log-entries';
import { databaseOf } from '@/shared/database';
import { type Language, MAIN, pick, type Translated } from '@/shared/languages/languages';
import { together } from '@/shared/members/register';
import { memberStatus } from '@/shared/members/status';
import { queueMessage } from '@/shared/messages/send';
import { matchName, matchTime } from '@/shared/matches/labels';
import { factsOf } from '@/shared/matches/take-in';
import { money } from '@/shared/payments/money';
import { fingerprint } from '@/shared/secrets';
import { eventTime, fits, mayCancel } from './events';
import { registrationLink } from './link';

/** Per hour, from one connection. High, because at a meeting many people share one. */
const PER_SOURCE = 60;
/** Per day. The confirmation goes to an address nobody checked, so it must not become a way to bother someone. */
const PER_ADDRESS = 5;
const KEEP_ANSWERS_DAYS = 30;
/** Counted from the last event of that guest. */
const KEEP_GUEST_MONTHS = 24;

const run = async <Row>(payload: Payload, query: ReturnType<typeof sql>, req?: PayloadRequest) => (await (await databaseOf(payload, req)).execute(query)).rows as Row[];

/** How full an event is. */
export async function seatsOf(payload: Payload, event: number, req?: PayloadRequest) {
  const [row] = await run<{ taken: number; waiting: number }>(payload, sql`
    SELECT coalesce(sum(places) FILTER (WHERE state = 'registered'), 0)::int AS taken, (count(*) FILTER (WHERE state = 'waiting'))::int AS waiting
    FROM event_registrations WHERE event_id = ${event}`, req);
  return row;
}

/** One registration at a time for each event, until it is saved: so the last place can never be given twice. */
async function forEvent<Result>(payload: Payload, event: number, by: TypedUser | undefined, logAs: LogAction | false, work: (req: PayloadRequest, event: Event) => Promise<Result>) {
  const req = await createLocalReq({ user: by, context: { logAs } }, payload);
  return together(req, async () => {
    await run(payload, sql`SELECT id FROM events WHERE id = ${event} FOR UPDATE`, req);
    // In all languages: the title goes into a message in the language of the person. `req` would otherwise keep that locale.
    return work(req, (await payload.findByID({ collection: 'events', id: event, locale: 'all', depth: 0, disableErrors: true, req })) as Event);
  });
}

const inLanguage = (event: Event, language: Language) => ({ etkinlik: pick(event.title as unknown as Translated, language).text, tarih: eventTime(event.startsAt, language) });

/** The confirmation that fits: a place, a place to pay for, or the waiting list. Whoever has no email address hears it from the board. */
function confirm(payload: Payload, event: Event, { id, name, email, member, language: code, state, amount, paidOn }: EventRegistration, req?: PayloadRequest, again = '') {
  const language = code as Language;
  const values = { ad: name.split(' ')[0], ...inLanguage(event, language), baglanti: registrationLink(id, language) };
  const to = { name, email, language, member: member as number | null };
  const shared = { cause: `${id}${again}`, to, req };
  if (state === 'waiting') return queueMessage(payload, { message: 'eventWaiting', values, ...shared });
  if (amount && !paidOn) return queueMessage(payload, { message: 'eventToPay', values: { ...values, tutar: money(amount, language) }, ...shared });
  return queueMessage(payload, { message: 'eventRegistration', values, ...shared });
}

export const isOnline = (event: Pick<Event, 'state'>) => (event.state as unknown as Translated)?.[MAIN] === 'published';
export const takesRegistrations = (event: Pick<Event, 'registration' | 'startsAt'>, now = Date.now()) => event.registration !== false && Date.parse(event.startsAt) > now;

/** Everything that is not cancelled counts, so nobody is on the list twice. */
export async function ownRegistration(payload: Payload, event: number, who: { member: number } | { email: string }, req?: PayloadRequest) {
  const { docs: [found] } = await payload.find({
    collection: 'event-registrations', depth: 0, limit: 1, req,
    where: { and: [{ event: { equals: event } }, { state: { not_equals: 'cancelled' } }, ...('member' in who ? [{ member: { equals: who.member } }] : [{ member: { exists: false } }, { email: { equals: who.email } }])] },
  });
  return found;
}

type Answers = { question: string; answer: string }[];
/** A member who is signed in, a family member they bring along, or what a guest typed. */
type Who = { member: number } | { member: number; by: number } | { name: string; email: string; source: string };
type Person = { who: Who; places: number; answers: Answers };
export type Joined = { refused: 'closed' | 'sign-in' | 'not-active' | 'too-many' } | { state: 'registered' | 'waiting'; id: number };

/** Registers someone, or puts them on the waiting list. Who is on the list already stays there, and a guest gets the mail once more. */
export const join = (payload: Payload, { event, language, ...person }: { event: number; language: Language } & Person) => joinTogether(payload, { event, language, people: [person] });

/** A family at once: everyone gets their own registration, and all of them get a place or nobody. The answer is about the first one. */
export async function joinTogether(payload: Payload, { event: id, language, people }: { event: number; language: Language; people: Person[] }): Promise<Joined> {
  return forEvent(payload, id, undefined, false, async (req, event) => {
    if (!event || !isOnline(event) || !takesRegistrations(event)) return { refused: 'closed' };
    const find = (member: number) => payload.findByID({ collection: 'members', id: member, depth: 0, req });
    const all: (Person & { member: Member | null; present?: EventRegistration })[] = [];
    for (const person of people) {
      const { who } = person;
      const member = 'member' in who ? await find(who.member) : null;
      if (event.membersOnly && !member) return { refused: 'sign-in' };
      if (event.membersOnly && memberStatus(member!) !== 'active') return { refused: 'not-active' };
      all.push({ ...person, member, present: await ownRegistration(payload, id, 'member' in who ? { member: who.member } : { email: who.email }, req) });
    }
    const seats = { capacity: event.capacity ?? null, ...(await seatsOf(payload, id, req)) };
    const newPlaces = (list: typeof all) => list.reduce((total, { places }) => total + places, 0);
    const state = fits(seats, newPlaces(all.filter(({ present, who }) => !present || !('member' in who)))) ? 'registered' : 'waiting';

    let first: Joined | undefined;
    for (const { who, places, answers, member, present } of all) {
      if (present) {
        if (!('member' in who)) await confirm(payload, event, present, req, `:${new Date().toISOString().slice(0, 10)}`); // once a day at most
        // A guest hears what a new one would hear, so the answer does not tell whether this address was on the list.
        first ??= { state: 'member' in who ? (present.state as 'registered' | 'waiting') : state, id: present.id };
        continue;
      }
      const source = 'source' in who ? fingerprint('source', who.source) : null;
      if (!('member' in who) && (await tooMany(payload, source!, who.email, req))) return { refused: 'too-many' };
      const by = 'by' in who ? who.by : null;
      // Without an account nobody can open the registration, so then whoever made it gets the mail.
      const email = !member ? (who as { email: string }).email : by && member.accountStatus !== 'active' ? (await find(by)).email : member.email;
      const registration = await payload.create({
        collection: 'event-registrations', depth: 0, req,
        data: {
          event: id, member: member?.id, registeredBy: by, name: member ? `${member.firstName} ${member.lastName}` : (who as { name: string }).name, email,
          language, places, state, answers, source, amount: Math.round((event.price ?? 0) * places * 100) / 100, code: randomBytes(16).toString('base64url'),
        },
      });
      await confirm(payload, event, registration, req);
      first ??= { state, id: registration.id };
    }
    return first!;
  });
}

async function tooMany(payload: Payload, source: string, email: string, req: PayloadRequest) {
  const [row] = await run<{ full: boolean }>(payload, sql`
    SELECT count(*) FILTER (WHERE source = ${source} AND created_at > now() - interval '1 hour') >= ${PER_SOURCE} OR count(*) FILTER (WHERE email = ${email}) >= ${PER_ADDRESS} AS full
    FROM event_registrations WHERE member_id IS NULL AND created_at > now() - interval '1 day'`, req);
  return row.full;
}

const find = (payload: Payload, id: number, req?: PayloadRequest) => payload.findByID({ collection: 'event-registrations', id, depth: 0, disableErrors: true, req });

/** Changes one registration while nothing else happens to its event. */
async function change(payload: Payload, id: number, by: TypedUser | undefined, logAs: LogAction | false, work: (given: { req: PayloadRequest; event: Event; registration: EventRegistration; set: (data: Partial<Pick<EventRegistration, 'state' | 'paidOn'>>) => Promise<EventRegistration> }) => Promise<string | void>) {
  const first = await find(payload, id);
  if (!first) return 'gone';
  return forEvent(payload, first.event as number, by, logAs, async (req, event) => {
    const registration = (await find(payload, id, req))!;
    return work({ req, event, registration, set: (data) => payload.update({ collection: 'event-registrations', id, data, depth: 0, req }) });
  });
}

/** By the person, until the moment the event says, or by a Board User, always. */
export const cancel = (payload: Payload, id: number, by?: TypedUser) =>
  change(payload, id, by, by ? 'registration-cancelled' : false, async ({ req, event, registration, set }) => {
    if (registration.state === 'cancelled') return;
    if (!by && !mayCancel(event)) return 'late';
    await set({ state: 'cancelled' });
    const { name, email, member, language } = registration;
    await queueMessage(payload, { message: 'eventCancelled', cause: String(id), to: { name, email, member: member as number | null, language: language as Language }, values: { ad: name.split(' ')[0], ...inLanguage(event, language as Language) }, req });
  });

/** From the waiting list, in the order the board chooses. */
export const givePlace = (payload: Payload, id: number, by: TypedUser) =>
  change(payload, id, by, 'place-given', async ({ req, event, registration, set }) => {
    if (registration.state !== 'waiting') return 'gone';
    const { taken } = await seatsOf(payload, event.id, req);
    if (event.capacity && taken + registration.places > event.capacity) return 'full';
    await confirm(payload, event, await set({ state: 'registered' }), req);
  });

export const markPaid = (payload: Payload, id: number, paid: boolean, by: TypedUser) =>
  change(payload, id, by, paid ? 'event-paid' : 'event-unpaid', async ({ registration, set }) => {
    if (registration.amount) await set({ paidOn: paid ? new Date().toISOString() : null });
  });

const ofMatch = (match: number): Where => ({ and: [{ 'event.match': { equals: match } }, { state: { not_equals: 'cancelled' } }] });
/** How many registrations there are for the events around a match. */
export const countForMatch = async (payload: Payload, match: number) => (await payload.count({ collection: 'event-registrations', where: ofMatch(match) })).totalDocs;

/** Tells everyone who is on the list of an event around this match its new time. Twice for the same time does nothing. */
export async function tellNewTime(payload: Payload, match: number) {
  const facts = factsOf(await payload.findByID({ collection: 'matches', id: match, depth: 0 }));
  const { docs } = await payload.find({ collection: 'event-registrations', where: ofMatch(match), pagination: false, depth: 0 });
  let told = 0;
  for (const { id, name, email, member, language } of docs) {
    const values = { ad: name.split(' ')[0], mac: matchName(facts), tarih: matchTime(facts, language as Language) };
    if (await queueMessage(payload, { message: 'matchTimeChanged', cause: `${id}:${facts.kickoff}`, to: { name, email, member: member as number | null, language: language as Language }, values })) told++;
  }
  return told;
}

/**
 * Every hour. The answers and messages of a guest go soon after the event. Name and address stay until the guest has not been at
 * an event for a long time, so it can be seen how often someone comes; after that only the number of people is left.
 */
export async function forgetGuests(payload: Payload) {
  await run(payload, sql`UPDATE event_registrations SET source = NULL WHERE source IS NOT NULL AND created_at < now() - interval '1 day'`);
  await run(payload, sql`
    WITH past AS (
      SELECT r.id FROM event_registrations r JOIN events e ON e.id = r.event_id
      WHERE r.member_id IS NULL AND r.email IS NOT NULL AND e.starts_at < now() - make_interval(days => ${KEEP_ANSWERS_DAYS})
    ), answers AS (DELETE FROM event_registrations_answers WHERE _parent_id IN (SELECT id FROM past))
    DELETE FROM sent_messages WHERE split_part(cause, ':', 1) IN ('eventRegistration', 'eventToPay', 'eventWaiting', 'eventCancelled', 'matchTimeChanged') AND split_part(cause, ':', 2) IN (SELECT id::text FROM past)`);
  await run(payload, sql`
    UPDATE event_registrations SET name = 'Misafir', email = NULL WHERE member_id IS NULL AND email IN (
      SELECT r.email FROM event_registrations r JOIN events e ON e.id = r.event_id
      WHERE r.member_id IS NULL AND r.email IS NOT NULL GROUP BY r.email HAVING max(e.starts_at) < now() - make_interval(months => ${KEEP_GUEST_MONTHS}))`);
}
