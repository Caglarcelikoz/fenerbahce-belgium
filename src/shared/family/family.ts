import { sql } from '@payloadcms/db-postgres';
import { createLocalReq, type Payload, type PayloadRequest, type TypedUser, type Where } from 'payload';
import type { FamilyLink } from '@/payload-types';
import { log, type LogAction } from '@/shared/collections/log-entries';
import { databaseOf } from '@/shared/database';
import { env } from '@/shared/env';
import { MAIN } from '@/shared/languages/languages';
import { plain } from '@/shared/members/names';
import { storedDay, today } from '@/shared/members/periods';
import { together } from '@/shared/members/register';
import { queueMessage } from '@/shared/messages/send';
import { isMinor, pairOf, REFUSALS } from './rules';

// Links are between two people, never a group: a link with one person shows nobody else (F3, F4).

const ASK_DAYS = 30;
/** Counts wrong ones as well, so nobody can try out numbers and names. */
const ASKS_PER_DAY = 10;

/** What linked adults see of each other (F4). The birth date only decides who is a child; it is never shown. */
const SHOWN = { firstName: true, lastName: true, memberNumber: true, validUntil: true, deactivatedOn: true, feeType: true, birthDate: true } as const;

const change = async <Result>(payload: Payload, by: TypedUser | undefined, work: (req: PayloadRequest) => Promise<Result>) => {
  const req = await createLocalReq({ user: by, context: { logAs: false } }, payload);
  return together(req, async () => {
    await (await databaseOf(payload, req)).execute(sql`SELECT pg_advisory_xact_lock(hashtext('family-links'))`);
    return work(req);
  });
};
async function note(req: PayloadRequest, action: LogAction, ...members: number[]) {
  for (const id of members) await log(req, { action, collection: 'members', record: String(id) });
}
const idOf = (value: FamilyLink['member'] | FamilyLink['relative']) => (typeof value === 'object' && value ? value.id : value) as number;

const around = (member: number): Where => ({ or: [{ member: { equals: member } }, { relative: { equals: member } }] });
const between = (one: number, other: number): Where => ({ or: [{ and: [{ member: { equals: one } }, { relative: { equals: other } }] }, { and: [{ member: { equals: other } }, { relative: { equals: one } }] }] });

/** Everyone linked to this member, for the board. `as` says what the other one is. */
export async function linkedTo(payload: Payload, member: number) {
  const { docs: links } = await payload.find({ collection: 'family-links', where: { and: [around(member), { state: { equals: 'linked' } }] }, sort: 'id', pagination: false, depth: 0 });
  if (!links.length) return [];
  const other = (link: FamilyLink) => (idOf(link.member) === member ? idOf(link.relative) : idOf(link.member));
  const { docs: people } = await payload.find({ collection: 'members', where: { id: { in: links.map(other) } }, pagination: false, depth: 0, select: SHOWN });
  return links.flatMap((link) => {
    const person = people.find(({ id }) => id === other(link));
    return person ? [{ ...person, link: link.id, as: link.kind === 'adult' ? ('adult' as const) : idOf(link.member) === member ? ('child' as const) : ('parent' as const) }] : [];
  });
}

/** The same as the member sees it. A child disappears on the 18th birthday, also when the hourly round has not been yet. */
export const familyOf = async (payload: Payload, member: number) =>
  (await linkedTo(payload, member)).filter((person) => !person.deactivatedOn && (person.as === 'adult' || (person.as === 'child' && isMinor(person))));

/** The check before a parent does anything for a child. */
export const isParentOf = async (payload: Payload, member: number, child: number) => (await familyOf(payload, member)).some(({ id, as }) => id === child && as === 'child');

type Registration = { member?: unknown; registeredBy?: unknown };
/** What someone may do with a registration of a member: everything with their own and that of a child, all but the QR code with one they made for a linked adult. */
export async function holdOn(payload: Payload, me: number | undefined, { member, registeredBy }: Registration): Promise<'own' | 'made' | null> {
  if (!me) return null;
  if (member === me) return 'own';
  const relative = (await familyOf(payload, me)).find(({ id }) => id === member);
  return relative?.as === 'child' ? 'own' : relative && registeredBy === me ? 'made' : null;
}

/** Who would like to be family of this member. */
export async function asksFor(payload: Payload, member: number) {
  const { docs } = await payload.find({
    collection: 'family-links', where: { and: [{ relative: { equals: member } }, { state: { equals: 'asked' } }, { createdAt: { greater_than: new Date(Date.now() - ASK_DAYS * 86_400_000).toISOString() } }] },
    sort: 'id', depth: 1, limit: 20, select: { member: true }, populate: { members: { firstName: true, lastName: true } },
  });
  return docs.flatMap(({ id, member: from }) => (typeof from === 'object' ? [{ id, name: `${from.firstName} ${from.lastName}` }] : []));
}

/** Asks another adult with an account. The answer is the same whether or not that member exists; only too many attempts are refused. */
export const ask = (payload: Payload, me: number, memberNumber: number | null, lastName: string) =>
  change(payload, undefined, async (req) => {
    const { rows: [{ count }] } = await (await databaseOf(payload, req)).execute(sql`SELECT count(*)::int AS count FROM family_links WHERE member_id = ${me} AND kind = 'adult' AND created_at > now() - interval '1 day'`);
    if (Number(count) >= ASKS_PER_DAY) return 'too-many' as const;
    const { docs: [found] } = await payload.find({ collection: 'members', where: { memberNumber: { equals: memberNumber ?? 0 } }, limit: 1, depth: 0, req });
    const fits = found && found.id !== me && found.accountStatus === 'active' && !found.deactivatedOn && !isMinor(found) && plain(found.lastName).trim() === plain(lastName).trim();
    const { docs: [present] } = fits ? await payload.find({ collection: 'family-links', where: between(me, found.id), limit: 1, depth: 0, req }) : { docs: [] };
    if (present?.state === 'asked' && idOf(present.relative) === me) {
      // They asked each other, so both agree.
      await payload.update({ collection: 'family-links', id: present.id, data: { state: 'linked' }, req });
      await note(req, 'family-joined', me);
    }
    if (!fits || present) {
      await payload.create({ collection: 'family-links', data: { member: me, kind: 'adult', state: 'missed' }, req });
      return 'sent' as const;
    }
    const { id } = await payload.create({ collection: 'family-links', data: { member: me, relative: found.id, kind: 'adult', state: 'asked' }, req });
    const { firstName, lastName: own } = await payload.findByID({ collection: 'members', id: me, depth: 0, select: { firstName: true, lastName: true }, req });
    await queueMessage(payload, {
      message: 'familyInvitation', cause: String(id), req, to: { name: `${found.firstName} ${found.lastName}`, email: found.email, language: found.language, member: found.id },
      values: { ad: found.firstName, aile: `${firstName} ${own}`, baglanti: new URL(`/${found.language ?? MAIN}/uyem/aile`, env.siteUrl).href },
    });
    return 'sent' as const;
  });

/** Only the one who was asked answers. Who said no is not asked again by the same person for a while, and the other is not told. */
export const answer = (payload: Payload, me: number, link: number, yes: boolean) =>
  change(payload, undefined, async (req) => {
    const found = await payload.findByID({ collection: 'family-links', id: link, depth: 0, disableErrors: true, req });
    if (!found || idOf(found.relative) !== me || found.state !== 'asked') return;
    await payload.update({ collection: 'family-links', id: link, data: { state: yes ? 'linked' : 'declined' }, req });
    if (yes) await note(req, 'family-joined', me);
  });

/** Either adult, at once. A child stays with the parent until the board changes it. */
export const leave = (payload: Payload, me: number, link: number) =>
  change(payload, undefined, async (req) => {
    const found = await payload.findByID({ collection: 'family-links', id: link, depth: 0, disableErrors: true, req });
    if (!found || found.kind !== 'adult' || found.state !== 'linked' || ![idOf(found.member), idOf(found.relative)].includes(me)) return;
    await payload.delete({ collection: 'family-links', id: link, req });
    await note(req, 'family-left', me);
  });

/** By the board, at once: nobody has to confirm it, and either adult can still leave. Gives back why it is not possible. */
export const linkByBoard = (payload: Payload, one: number, other: number, by: TypedUser) =>
  change(payload, by, async (req) => {
    const pair = pairOf(await payload.findByID({ collection: 'members', id: one, depth: 0, req }), await payload.findByID({ collection: 'members', id: other, depth: 0, req }));
    if ('refused' in pair) return REFUSALS[pair.refused];
    const { docs: [present] } = await payload.find({ collection: 'family-links', where: between(one, other), limit: 1, depth: 0, req });
    if (present?.state === 'linked') return 'Bu iki üye zaten bağlı.';
    if (present) await payload.delete({ collection: 'family-links', id: present.id, req });
    await payload.create({ collection: 'family-links', data: { ...pair, state: 'linked' }, req });
    await note(req, 'family-linked', one, other);
  });

export const unlinkByBoard = (payload: Payload, link: number, by: TypedUser) =>
  change(payload, by, async (req) => {
    const found = await payload.findByID({ collection: 'family-links', id: link, depth: 0, disableErrors: true, req });
    if (found?.state !== 'linked') return;
    await payload.delete({ collection: 'family-links', id: link, req });
    await note(req, 'family-unlinked', idOf(found.member), idOf(found.relative));
  });

/** For whoever is removed from the membership or from the register. Part of that change. */
export const endFamily = (payload: Payload, member: number, req: PayloadRequest) => payload.delete({ collection: 'family-links', where: around(member), depth: 0, req });

/** Every member with a family, for the filter of the list. */
export async function withFamily(payload: Payload) {
  const { docs } = await payload.find({ collection: 'family-links', where: { state: { equals: 'linked' } }, pagination: false, depth: 0, select: { member: true, relative: true } });
  return new Set(docs.flatMap(({ member, relative }) => [idOf(member), idOf(relative)]));
}

/** Every hour: old questions go, and who turned 18 stands alone. The board helps them to an account of their own (F5). */
export async function growUp(payload: Payload) {
  await payload.db.drizzle.execute(sql`DELETE FROM family_links WHERE (state = 'missed' AND created_at < now() - interval '1 day') OR (state IN ('asked', 'declined') AND created_at < now() - make_interval(days => ${ASK_DAYS}))`);
  const { docs } = await payload.find({ collection: 'family-links', where: { and: [{ kind: { equals: 'child' } }, { state: { equals: 'linked' } }] }, pagination: false, depth: 1, populate: { members: { birthDate: true } } });
  const grown = new Set(docs.flatMap(({ relative }) => (typeof relative === 'object' && relative?.birthDate && !isMinor(relative) ? [relative.id] : [])));
  for (const id of grown) {
    await change(payload, undefined, async (req) => {
      const { docs: ended } = await payload.delete({ collection: 'family-links', where: { and: [{ relative: { equals: id } }, { kind: { equals: 'child' } }] }, depth: 0, req });
      if (!ended.length) return;
      const dueOn = storedDay(new Date(Date.parse(today()) + 14 * 86_400_000).toISOString().slice(0, 10));
      await payload.create({ collection: 'tasks', data: { area: 'members', title: '18 yaşına giren üye: aidat türünü değiştir ve hesabını açmasına yardım et', link: `/uyeler/${id}`, dueOn, done: false }, req });
    });
  }
}
