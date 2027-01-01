import 'server-only';
import config from '@payload-config';
import { getPayload, type Payload } from 'payload';
import type { Page } from '@/payload-types';
import { documentLink } from '@/shared/files/site-documents';
import { type Language, MAIN, pick, type Translated } from '@/shared/languages/languages';
import { pageAt, pagePath } from '@/shared/pages/addresses';
import { beginning, everyNode, type Node, nodesOf, wordsOf } from '@/shared/rich-text/nodes';
import { keep } from '@/site/content';
import { inEach, type Photo, photosOf, publishedIn } from '@/site/news/read';

/** `language` is that of the words: Turkish when there is no translation. */
export type Moment = { id: string; year: string; title: string; text: string; language: Language; photo: Photo | null };
export type SitePage = {
  path: string; title: string; language: Language; languages: Language[]; description: string; photo: Photo | null; body: Node[]; photos: Record<string, Photo>;
  documents: { id: number; name: string; link: string }[]; story: Moment[];
};

async function storyIn(payload: Payload, language: Language): Promise<Moment[]> {
  const moments = ((await payload.findGlobal({ slug: 'story', locale: 'all', depth: 0 })).moments ?? []).filter(({ visible }) => visible);
  const photos = await photosOf(payload, moments.map(({ photo }) => photo), language);
  return moments.map(({ id, year, title, text, photo }) => {
    // Both in one language, never a Dutch title above a Turkish text.
    const [titles, texts] = [title as unknown as Translated, text as unknown as Translated];
    const shown = titles?.[language]?.trim() && texts?.[language]?.trim() ? language : MAIN;
    return { id: String(id), year, title: pick(titles, shown).text, text: pick(texts, shown).text, language: shown, photo: photos[String(photo)] ?? null };
  });
}

async function sitePage(payload: Payload, doc: Page, language: Language, asked: Language): Promise<SitePage> {
  const body = nodesOf(inEach(doc.body)[language]);
  const ids = (doc.documents ?? []).map((one) => Number(one));
  const [photos, { docs }, story] = await Promise.all([
    photosOf(payload, [doc.photo, ...everyNode(body).filter(({ type }) => type === 'upload').map(({ value }) => value)], asked),
    ids.length ? payload.find({ collection: 'documents', where: { id: { in: ids } }, locale: 'all', depth: 0, pagination: false }) : { docs: [] },
    doc.story ? storyIn(payload, asked) : [],
  ]);
  return {
    path: pagePath(doc.address ?? ''), title: inEach<string>(doc.title)[language] ?? '', language, languages: publishedIn(doc), photo: photos[String(doc.photo)] ?? null, body, photos, story,
    description: inEach<string>(doc.description)[language]?.trim() || beginning(wordsOf({ root: { children: body } })),
    documents: ids.flatMap((id) => { const one = docs.find((saved) => saved.id === id); return one?.key ? [{ id, name: pick(one.name as unknown as Translated, asked).text, link: documentLink(one.key) }] : []; }),
  };
}

/** Also finds a page by an address it had before; `path` then says where it is now. */
export const pageOn = keep('page-on', async (language: Language, address: string) => {
  const payload = await getPayload({ config });
  const { docs } = await payload.find({ collection: 'pages', where: { [`state.${MAIN}`]: { equals: 'published' } }, pagination: false, depth: 0, select: { address: true, oldAddresses: true } });
  const found = pageAt(docs, address);
  if (!found) return null;
  const doc = await payload.findByID({ collection: 'pages', id: found.id, locale: 'all', depth: 0 });
  return sitePage(payload, doc, publishedIn(doc).includes(language) ? language : MAIN, language);
});

/** As it is saved now, published or not. Shows this language as soon as it has a title. */
export async function pagePreview(language: Language, id: number) {
  const payload = await getPayload({ config });
  const doc = await payload.findByID({ collection: 'pages', id, locale: 'all', depth: 0, disableErrors: true });
  return doc ? sitePage(payload, doc, inEach<string>(doc.title)[language] ? language : MAIN, language) : null;
}
