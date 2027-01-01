import 'server-only';
import config from '@payload-config';
import { getPayload, type Payload, type Where } from 'payload';
import type { News, Photo as SavedPhoto } from '@/payload-types';
import { photoLink, photoSources } from '@/shared/files/site-photos';
import { type Language, LANGUAGE_CODES, MAIN, pick, type Translated } from '@/shared/languages/languages';
import { CATEGORIES, type Category, newsPath } from '@/shared/news/news';
import { beginning, everyNode, type Node, nodesOf, wordsOf } from '@/shared/rich-text/nodes';
import { keep } from '@/site/content';

const PER_PAGE = 12;

/** The cache shows its first visitor an old answer after a quiet time. Part of the question, this keeps planned news from being late. */
function timely<Arguments extends unknown[], Result>(name: string, read: (...given: Arguments) => Promise<Result>) {
  const kept = keep(name, (...all: [round: number, ...Arguments]) => read(...(all.slice(1) as Arguments)));
  return (...given: Arguments) => kept(Math.floor(Date.now() / 20_000), ...given);
}

export type Photo = { src: string; sources: string; width: number; height: number; alt: string; /** The part that has to stay in view. */ focus: string };
export type NewsItem = {
  id: number; path: string; title: string; category: Category; date: string; photo: Photo | null;
  /** The language of the words: Turkish when there is no translation. */
  language: Language;
};
export type Article = NewsItem & { body: Node[]; description: string; photos: Record<string, Photo>; /** In which languages it is published. */ languages: Language[] };

export const inEach = <Value>(value: unknown) => (value ?? {}) as Partial<Record<Language, Value | null>>;

function photo(saved: SavedPhoto, language: Language): Photo | null {
  const { key, width, height, focalX, focalY } = saved;
  if (!key || !width || !height) return null;
  return { src: photoLink(key, 960), sources: photoSources(key, width), width, height, alt: pick(saved.alt as unknown as Translated, language).text, focus: `${focalX ?? 50}% ${focalY ?? 50}%` };
}

export async function photosOf(payload: Payload, ids: unknown[], language: Language) {
  const known = [...new Set(ids.filter((id): id is number => typeof id === 'number'))];
  const { docs } = known.length ? await payload.find({ collection: 'photos', where: { id: { in: known } }, locale: 'all', depth: 0, pagination: false }) : { docs: [] };
  return Object.fromEntries(docs.flatMap((saved) => { const shown = photo(saved, language); return shown ? [[String(saved.id), shown]] : []; }));
}

function summary(doc: News, language: Language, photos: Record<string, Photo>): NewsItem {
  const titles = inEach<string>(doc.title);
  return {
    id: doc.id, language, title: titles[language] ?? '', path: newsPath(doc.id, titles[MAIN] ?? ''),
    category: Object.hasOwn(CATEGORIES, doc.category) ? doc.category : 'association', date: doc.publishOn, photo: photos[String(doc.photo)] ?? null,
  };
}

/** A translation only counts when it is published itself. */
export const publishedIn = (doc: { state?: unknown }) => LANGUAGE_CODES.filter((code) => inEach<string>(doc.state)[code] === 'published');
const online = (): Where => ({ and: [{ [`state.${MAIN}`]: { equals: 'published' } }, { publishOn: { less_than_equal: new Date().toISOString() } }] });

export const newsList = timely('news-list', async (language: Language, page: number) => {
  const payload = await getPayload({ config });
  const { docs, totalPages } = await payload.find({ collection: 'news', where: online(), sort: ['-publishOn', '-id'], limit: PER_PAGE, page, locale: 'all', depth: 0, select: { title: true, state: true, category: true, publishOn: true, photo: true } });
  const photos = await photosOf(payload, docs.map((doc) => doc.photo), language);
  return { pages: totalPages, items: (docs as News[]).map((doc) => summary(doc, publishedIn(doc).includes(language) ? language : MAIN, photos)) };
});

async function article(payload: Payload, doc: News, language: Language): Promise<Article> {
  const body = nodesOf(inEach(doc.body)[language]);
  const photos = await photosOf(payload, [doc.photo, ...everyNode(body).filter(({ type }) => type === 'upload').map(({ value }) => value)], language);
  return { ...summary(doc, language, photos), body, photos, languages: publishedIn(doc), description: inEach<string>(doc.description)[language]?.trim() || beginning(wordsOf({ root: { children: body } })) };
}

export const newsArticle = timely('news-article', async (language: Language, id: number) => {
  const payload = await getPayload({ config });
  const { docs: [doc] } = await payload.find({ collection: 'news', where: { and: [{ id: { equals: id } }, online()] }, locale: 'all', depth: 0, limit: 1 });
  return doc ? article(payload, doc, publishedIn(doc).includes(language) ? language : MAIN) : null;
});

/** As it is saved now, published or not. Shows this language as soon as it has a title. */
export async function newsPreview(language: Language, id: number) {
  const payload = await getPayload({ config });
  const doc = await payload.findByID({ collection: 'news', id, locale: 'all', depth: 0, disableErrors: true });
  return doc ? article(payload, doc, inEach<string>(doc.title)[language] ? language : MAIN) : null;
}
