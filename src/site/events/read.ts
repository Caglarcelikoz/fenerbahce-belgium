import 'server-only';
import config from '@payload-config';
import { getPayload, type Payload, type Where } from 'payload';
import type { Event } from '@/payload-types';
import { eventPath } from '@/shared/events/events';
import { type Language, MAIN } from '@/shared/languages/languages';
import { type AskedQuestion, questionsIn } from '@/shared/questions/questions';
import { beginning, everyNode, type Node, nodesOf, wordsOf } from '@/shared/rich-text/nodes';
import { timely } from '@/site/content';
import { type ShownMatch, shownMatch } from '@/site/matches/read';
import { inEach, type Photo, photosOf, publishedIn } from '@/site/news/read';

export type EventItem = {
  id: number; path: string; title: string; startsAt: string; place: string; price: number; membersOnly: boolean; photo: Photo | null;
  /** The language of the words: Turkish when there is no translation. */
  language: Language;
};
export type EventPage = EventItem & {
  address: string; match: ShownMatch | null; body: Node[]; description: string; photos: Record<string, Photo>; languages: Language[];
  registration: boolean; capacity: number | null; perPerson: number; cancelUntil: string | null; questions: AskedQuestion[];
};

/** An evening that has begun is still on the list. */
const LASTS = 6 * 3_600_000;
const PAST = 12;

const online: Where = { [`state.${MAIN}`]: { equals: 'published' } };

function summary(doc: Event, language: Language, photos: Record<string, Photo>): EventItem {
  const titles = inEach<string>(doc.title);
  return {
    id: doc.id, language, title: titles[language] ?? '', path: eventPath(doc.id, titles[MAIN] ?? ''), startsAt: doc.startsAt, place: doc.place,
    price: doc.price ?? 0, membersOnly: !!doc.membersOnly, photo: photos[String(doc.photo)] ?? null,
  };
}
const shownIn = (doc: Event, language: Language) => (publishedIn(doc).includes(language) ? language : MAIN);

export const eventsList = timely('events-list', async (language: Language) => {
  const payload = await getPayload({ config });
  const border = new Date(Date.now() - LASTS).toISOString();
  const find = async (startsAt: Where[string], sort: string, limit: number) => (await payload.find({ collection: 'events', where: { and: [online, { startsAt }] }, sort, limit, pagination: false, locale: 'all', depth: 0 })).docs;
  const [coming, past] = await Promise.all([find({ greater_than: border }, 'startsAt', 60), find({ less_than_equal: border }, '-startsAt', PAST)]);
  const photos = await photosOf(payload, coming.map((doc) => doc.photo), language);
  const items = (docs: Event[]) => docs.map((doc) => summary(doc, shownIn(doc, language), photos));
  return { coming: items(coming), past: items(past) };
});

async function whole(payload: Payload, doc: Event, language: Language): Promise<EventPage> {
  const body = nodesOf(inEach(doc.body)[language]);
  const photos = await photosOf(payload, [doc.photo, ...everyNode(body).filter(({ type }) => type === 'upload').map(({ value }) => value)], language);
  return {
    ...summary(doc, language, photos), address: doc.address ?? '', match: await shownMatch(payload, doc.match), body, photos, languages: publishedIn(doc),
    description: inEach<string>(doc.description)[language]?.trim() || beginning(wordsOf({ root: { children: body } })),
    registration: doc.registration !== false, capacity: doc.capacity ?? null, perPerson: doc.perPerson, cancelUntil: doc.cancelUntil ?? null, questions: questionsIn(doc.questions, language),
  };
}

export const eventPage = timely('event-page', async (language: Language, id: number) => {
  const payload = await getPayload({ config });
  const { docs: [doc] } = await payload.find({ collection: 'events', where: { and: [{ id: { equals: id } }, online] }, locale: 'all', depth: 0, limit: 1 });
  return doc ? whole(payload, doc, shownIn(doc, language)) : null;
});

/** As it is saved now, published or not. Shows this language as soon as it has a title. */
export async function eventPreview(language: Language, id: number) {
  const payload = await getPayload({ config });
  const doc = await payload.findByID({ collection: 'events', id, locale: 'all', depth: 0, disableErrors: true });
  return doc ? whole(payload, doc, inEach<string>(doc.title)[language] ? language : MAIN) : null;
}

/** One event, for the news about it and for who is registered, who also sees it after it went offline. */
export async function shownEvent(payload: Payload, id: unknown, language: Language, always = false): Promise<EventItem | null> {
  const { docs: [doc] } = typeof id === 'number' ? await payload.find({ collection: 'events', where: { and: [{ id: { equals: id } }, ...(always ? [] : [online])] }, locale: 'all', depth: 0, limit: 1 }) : { docs: [] };
  return doc ? summary(doc, always && inEach<string>(doc.title)[language] ? language : shownIn(doc, language), {}) : null;
}
