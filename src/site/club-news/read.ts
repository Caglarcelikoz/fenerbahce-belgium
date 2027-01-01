import 'server-only';
import config from '@payload-config';
import { getPayload } from 'payload';
import { isHeadlineLink } from '@/shared/club-news/feed';
import { keep } from '@/site/content';

const SHOWN = 6;

/** Featured first, then the newest. Without the automatic ones when the source is switched off. */
export const clubNews = keep('club-news', async () => {
  const payload = await getPayload({ config });
  const { active } = await payload.findGlobal({ slug: 'club-news-source', depth: 0 });
  const { docs } = await payload.find({
    collection: 'club-news', depth: 0, limit: SHOWN, pagination: false, sort: ['-featured', '-publishedOn', '-id'], select: { title: true, link: true, publishedOn: true },
    where: { and: [{ visible: { equals: true } }, ...(active ? [] : [{ origin: { equals: 'hand' } }])] },
  });
  return docs.filter(({ link }) => isHeadlineLink(link)).map(({ id, title, link, publishedOn }) => ({ id, title, link, date: publishedOn }));
});
