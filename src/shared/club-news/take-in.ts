import { sql } from '@payloadcms/db-postgres';
import type { Payload } from 'payload';
import { type Headline, onlyNew, readFeed } from './feed';

/** The one place that knows where headlines come from. When the club gives a list of its own, only this address and `readFeed` change. */
const SOURCE = 'https://news.google.com/rss/search?q=site:fenerbahce.org&hl=tr&gl=TR&ceid=TR:tr';
const LARGEST = 3_000_000;
const KEPT_DAYS = 60;

async function read(now: Date): Promise<Headline[] | null> {
  try {
    const response = await fetch(process.env.CLUB_NEWS_FEED ?? SOURCE, { cache: 'no-store', signal: AbortSignal.timeout(20_000) });
    const text = response.ok ? await response.text() : '';
    const found = text.length <= LARGEST ? readFeed(text, now) : null;
    if (!found) console.error(`No club news: the source answered ${response.status} without headlines.`);
    return found;
  } catch (error) {
    console.error('No club news: the source cannot be reached.', error);
    return null;
  }
}

/** Called every hour, asks the source once a day. After a failure it tries again six hours later, and what is there stays. */
export async function takeInClubNews(payload: Payload, now = new Date()) {
  const db = payload.db.drizzle;
  // Taken by one round only, also when two run at the same time.
  const { rows } = await db.execute(sql`
    UPDATE club_news_source SET checked_at = now() WHERE active
      AND (succeeded_at IS NULL OR succeeded_at < now() - interval '23 hours 30 minutes') AND (checked_at IS NULL OR checked_at < now() - interval '5 hours 30 minutes')
    RETURNING id`);
  if (!rows.length) return;
  const found = await read(now);
  if (!found) return;
  const context = { logAs: false } as const;
  const { docs: known } = await payload.find({ collection: 'club-news', pagination: false, depth: 0, select: { guid: true, title: true } });
  for (const headline of onlyNew(found, known)) await payload.create({ collection: 'club-news', data: { ...headline, origin: 'source', visible: true, featured: false }, context });
  await payload.delete({ collection: 'club-news', where: { and: [{ origin: { equals: 'source' } }, { featured: { not_equals: true } }, { publishedOn: { less_than: new Date(now.getTime() - KEPT_DAYS * 86_400_000).toISOString() } }] }, context });
  await db.execute(sql`UPDATE club_news_source SET succeeded_at = now()`);
}
