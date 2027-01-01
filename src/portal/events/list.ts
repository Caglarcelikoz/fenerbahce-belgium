import type { Payload, TypedUser } from 'payload';
import type { Event, EventRegistration } from '@/payload-types';
import { eventTime, REGISTRATION_STATES } from '@/shared/events/events';
import { MAIN, pick, type Translated } from '@/shared/languages/languages';
import { dateText, memberNumberText } from '@/shared/members/labels';
import { eventReference } from '@/shared/payments/reference';

export type Registration = EventRegistration & { number: number | null };

/** Of an event the board needs more than it may read in the content: this much anyone with rights on registrations sees. */
export const EVENT = { title: true, state: true, startsAt: true, place: true, capacity: true, price: true, registration: true, match: true } as const;
export const titleOf = (event: Pick<Event, 'title'>) => pick(event.title as unknown as Translated, MAIN).text || 'Başlıksız';

/** Who registered, the waiting list in the order in which people came. Of a member only the number is added. */
export async function registrationsOf(payload: Payload, event: number, user: TypedUser): Promise<Registration[]> {
  const { docs } = await payload.find({ collection: 'event-registrations', where: { event: { equals: event } }, sort: 'id', pagination: false, depth: 0, user, overrideAccess: false });
  const ids = docs.flatMap(({ member }) => (member ? [member as number] : []));
  const { docs: members } = ids.length ? await payload.find({ collection: 'members', where: { id: { in: ids } }, pagination: false, depth: 0, select: { memberNumber: true } }) : { docs: [] };
  const numbers = new Map(members.map(({ id, memberNumber }) => [id, memberNumber]));
  return docs.map((doc) => ({ ...doc, number: numbers.get(doc.member as number) ?? null }));
}

/** One column for every question that was ever answered, so an answer to a question that changed is not lost. */
export function table(rows: Registration[]) {
  const questions = [...new Set(rows.flatMap(({ answers }) => (answers ?? []).map(({ question }) => question)))];
  const paid = rows.some(({ amount }) => amount > 0);
  return [
    ['Ad soyad', 'Üye no', 'Kişi sayısı', 'Durum', ...(paid ? ['Tutar (€)', 'Ödendi', 'Ödeme açıklaması'] : []), 'E-posta', 'Kayıt zamanı', ...questions],
    ...rows.map(({ id, name, number, places, state, amount, paidOn, email, createdAt, answers }) => [
      name, number ? memberNumberText(number) : 'Misafir', places, REGISTRATION_STATES[state],
      ...(paid ? [String(amount).replace('.', ','), paidOn ? dateText(paidOn) : amount ? 'Hayır' : '', amount ? eventReference(id) : ''] : []),
      email, eventTime(createdAt), ...questions.map((asked) => answers?.find(({ question }) => question === asked)?.answer),
    ]),
  ];
}
