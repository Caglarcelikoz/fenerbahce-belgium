import { createLocalReq, type Payload, type PayloadRequest, type TypedUser } from 'payload';
import type { Member, WaitingMember } from '@/payload-types';
import { log } from '@/shared/collections/log-entries';
import { saveNumber } from '@/shared/identity/records';
import { seal, unseal } from '@/shared/identity/seal';
import { memberNumberText } from '@/shared/members/labels';
import { endOfPeriod, storedDay, today } from '@/shared/members/periods';
import { alone, together } from '@/shared/members/register';
import { euro } from '@/shared/payments/labels';
import { feeOn, minus } from '@/shared/payments/rules';
import { WORKBOOK_YEAR } from './labels';
import type { Person, WorkbookPayment } from './workbook';

// The old member list: everyone waits here until the board confirms that person. Each step does everything or nothing.

/** What the rules refuse, in words for the board. */
export class WaitingRefused extends Error {
  constructor(message: string, /** The field it is about. */ readonly field?: string) { super(message); }
}

const sealedFor = (memberNumber: number) => `waiting:${memberNumber}`;
const changeBy = (payload: Payload, by: TypedUser) => createLocalReq({ user: by, context: { logAs: false } }, payload);

/** Who of these people is not known yet, and whose number already belongs to a member from somewhere else. */
export async function compare(payload: Payload, people: Person[], req?: PayloadRequest) {
  const numbers = { memberNumber: { in: people.map(({ memberNumber }) => memberNumber) } };
  const { docs: known } = await payload.find({ collection: 'waiting-members', where: numbers, pagination: false, depth: 0, select: { memberNumber: true }, req });
  const { docs: members } = await payload.find({ collection: 'members', where: numbers, pagination: false, depth: 0, select: { memberNumber: true }, req });
  const [listed, taken] = [known, members].map((docs) => new Set(docs.map(({ memberNumber }) => memberNumber)));
  const unknown = people.filter(({ memberNumber }) => !listed.has(memberNumber));
  return { known: people.length - unknown.length, taken: unknown.filter(({ memberNumber }) => taken.has(memberNumber)), fresh: unknown.filter(({ memberNumber }) => !taken.has(memberNumber)) };
}

/** Only adds who is new. Whoever is on the list already stays as the board left it. */
export async function addPeople(payload: Payload, people: Person[], by: TypedUser) {
  const req = await changeBy(payload, by);
  return together(req, async () => {
    await alone(payload, req);
    const { fresh } = await compare(payload, people, req);
    for (const { memberNumber, firstName, lastName, doubts, details, numbers } of fresh) {
      await payload.create({
        collection: 'waiting-members', req,
        data: { memberNumber, firstName, lastName, state: 'waiting', doubts, details, numberKinds: numbers.map(({ kind }) => kind), sealed: numbers.length ? seal(JSON.stringify(numbers), sealedFor(memberNumber)) : null },
      });
    }
    if (fresh.length) await log(req, { action: 'members-imported', details: String(fresh.length) });
    return fresh.length;
  });
}

async function find(payload: Payload, id: number, state: WaitingMember['state'], req: PayloadRequest) {
  await alone(payload, req);
  const person = await payload.findByID({ collection: 'waiting-members', id, depth: 0, disableErrors: true, req });
  if (person?.state !== state) throw new WaitingRefused('Bu kişi için bu arada karar verilmiş. Sayfayı yenile.');
  return person;
}
const numbersOf = ({ sealed, memberNumber }: WaitingMember): Person['numbers'] => (sealed ? JSON.parse(unseal(sealed, sealedFor(memberNumber))) : []);
const decision = (by: TypedUser) => ({ decidedAt: new Date().toISOString(), decidedBy: by.collection === 'board-users' ? by.id : null });

export type Confirmed = {
  memberNumber: number;
  member: Pick<Member, 'firstName' | 'lastName' | 'feeType'> & Partial<Pick<Member, 'birthDate' | 'gender' | 'phone' | 'email' | 'country' | 'province' | 'address' | 'postalCode' | 'city' | 'congressMember' | 'congressNumber' | 'cardPrinted'>>;
  /** Null when this person did not pay. Says nothing for an exempt child. */
  payment: (Omit<WorkbookPayment, 'amount'> & { amount: number; /** The board accepts less than the fee. */ enough: boolean }) | null;
  /** What the board made of the identity numbers after opening them. Without this they stay as the workbook has them. */
  numbers?: Person['numbers'];
};

/** The period that a payment from before the portal gives: twelve months from that day, or the year of the workbook when nobody knows the day. */
export const oldPeriod = (paidOn: string | null) => (paidOn ? { startsOn: paidOn, endsOn: endOfPeriod(paidOn) } : { startsOn: `${WORKBOOK_YEAR}-01-01`, endsOn: `${WORKBOOK_YEAR}-12-31` });

/** Makes the member with the own number, the last payment and the identity numbers. Nobody gets a message. */
export async function confirmPerson(payload: Payload, id: number, { memberNumber, member: data, payment, numbers }: Confirmed, by: TypedUser) {
  const req = await changeBy(payload, by);
  return together(req, async () => {
    const person = await find(payload, id, 'waiting', req);
    const same = { memberNumber: { equals: memberNumber } };
    const { docs: [holder] } = await payload.find({ collection: 'members', where: same, limit: 1, depth: 0, req });
    const { docs: [other] } = await payload.find({ collection: 'waiting-members', where: { and: [same, { id: { not_equals: id } }] }, limit: 1, depth: 0, req });
    const owner = holder ?? other;
    if (owner) throw new WaitingRefused(`${memberNumberText(memberNumber)} numarası başkasında: ${[owner.firstName, owner.lastName].filter(Boolean).join(' ')}.`, 'memberNumber');

    const pays = data.feeType === 'child' ? null : payment;
    const { docs: years } = await payload.find({ collection: 'fees', pagination: false, depth: 0, req });
    const period = pays && oldPeriod(pays.paidOn);
    const expected = pays && feeOn(years, data.feeType, pays.paidOn ?? period!.endsOn);
    if (pays?.paidOn && pays.paidOn > today()) throw new WaitingRefused('Ödeme tarihi bugünden sonra olamaz.', 'paidOn');
    if (pays && expected === null) throw new WaitingRefused('Bu tarih ve aidat türü için tutar girilmemiş. Önce aidat tutarlarını tamamla.');
    if (pays && pays.amount < expected! && !pays.enough) throw new WaitingRefused(`Bu aidat türünde beklenen tutar ${euro(expected!)}. Daha azını kabul ediyorsan “Aidattan az olsa da tam ödeme say” kutusunu işaretle.`, 'amount');

    // Who did not pay had a membership before the workbook started, so it is over and the number stays.
    const validUntil = period ? storedDay(period.endsOn) : data.feeType === 'child' ? null : storedDay(`${WORKBOOK_YEAR - 1}-12-31`);
    const { id: memberId } = await payload.create({ collection: 'members', data: { ...data, memberNumber, validUntil, accountStatus: 'none' }, req });
    if (pays && period) {
      const { id: periodId } = await payload.create({ collection: 'membership-periods', data: { member: memberId, startsOn: storedDay(period.startsOn), endsOn: storedDay(period.endsOn) }, req });
      const day = storedDay(pays.paidOn ?? period.endsOn);
      await payload.create({
        collection: 'payments', req,
        data: {
          member: memberId, amount: pays.amount, expected: expected!, feeType: data.feeType as Exclude<Member['feeType'], 'child'>, support: Math.max(minus(pays.amount, expected!), 0),
          method: pays.method, paidOn: day, dayUnknown: !pays.paidOn, period: periodId, confirmedOn: day, confirmedBy: by.collection === 'board-users' ? by.id : null,
        },
      });
    }
    for (const { kind, number } of numbers ?? numbersOf(person)) await saveNumber(payload, req, { member: memberId }, kind, number);
    await payload.update({
      collection: 'waiting-members', id, req,
      data: { memberNumber, firstName: data.firstName, lastName: data.lastName, state: 'confirmed', member: memberId, doubts: null, details: null, numberKinds: null, sealed: null, ...decision(by) },
    });
    await log(req, { action: 'waiting-confirmed', collection: 'members', record: String(memberId) });
    return memberId;
  });
}

/** Check first who asks. It is in the log before anyone sees them. */
export async function openNumbers(payload: Payload, id: number, by: TypedUser) {
  const req = await changeBy(payload, by);
  return together(req, async () => {
    const person = await find(payload, id, 'waiting', req);
    await log(req, { action: 'identity-opened', collection: 'waiting-members', record: String(id) });
    return numbersOf(person);
  });
}

/** Does not become a member. The number stays taken, and the board can change its mind. */
export async function skipPerson(payload: Payload, id: number, reason: string, by: TypedUser) {
  const req = await changeBy(payload, by);
  await together(req, async () => {
    await find(payload, id, 'waiting', req);
    await payload.update({ collection: 'waiting-members', id, data: { state: 'skipped', reason, ...decision(by) }, req });
    await log(req, { action: 'waiting-skipped', collection: 'waiting-members', record: String(id) });
  });
}

export async function returnPerson(payload: Payload, id: number, by: TypedUser) {
  const req = await changeBy(payload, by);
  await together(req, async () => {
    await find(payload, id, 'skipped', req);
    await payload.update({ collection: 'waiting-members', id, data: { state: 'waiting', reason: null, decidedAt: null, decidedBy: null }, req });
    await log(req, { action: 'waiting-returned', collection: 'waiting-members', record: String(id) });
  });
}
