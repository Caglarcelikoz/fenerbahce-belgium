// Reads the list of headlines. Only title, day and link: never the text or a picture of an article.

export type Headline = { guid: string; title: string; link: string; publishedOn: string };

const DAY = 86_400_000;
/** Older headlines are not taken in. Must stay below the time they are kept, or a removed one would come back. */
export const NEWEST_DAYS = 14;
const MOST = 30;

const NAMED: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
const character = (code: number) => (code > 31 && code <= 0x10ffff ? String.fromCodePoint(code) : ' ');
const decode = (text: string) => text.replace(/&(?:#x([0-9a-f]{1,6})|#(\d{1,7})|(\w{2,6}));/gi, (all, hex, number, name) => (hex ? character(parseInt(hex, 16)) : number ? character(Number(number)) : (NAMED[name] ?? all)));

function valueOf(item: string, tag: string) {
  const inside = new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`).exec(item)?.[1].trim() ?? '';
  return (/^<!\[CDATA\[([\s\S]*)\]\]>$/.exec(inside)?.[1] ?? decode(inside)).replace(/\s+/g, ' ').trim();
}

const hostOf = (link: string) => (URL.canParse(link) && new URL(link).protocol === 'https:' ? new URL(link).hostname : '');
/** The club's own site. */
export const isClubLink = (link: string) => /(^|\.)fenerbahce\.org$/.test(hostOf(link));
/** Google gives an address of its own, that leads to the article. */
export const isHeadlineLink = (link: string) => isClubLink(link) || hostOf(link) === 'news.google.com';

/** The same headline written a little differently is still the same one. */
export const plainTitle = (title: string) => title.toLocaleLowerCase('tr').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

/** New headlines of the club itself, newest first. Null when this is not a list with news of the club. */
export function readFeed(xml: string, now: Date): Headline[] | null {
  const all = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].flatMap(([, item]): Headline[] => {
    const source = decode(/<source\s[^>]*url="([^"]*)"/.exec(item)?.[1] ?? '');
    const [guid, link, time] = [valueOf(item, 'guid'), valueOf(item, 'link'), Date.parse(valueOf(item, 'pubDate'))];
    const title = valueOf(item, 'title').replace(/\s+-\s+fenerbah[cç]e\.org$/i, '').trim();
    return guid && guid.length <= 1000 && title && title.length <= 200 && link.length <= 2000 && isClubLink(source) && isHeadlineLink(link) && !Number.isNaN(time) ? [{ guid, title, link, publishedOn: new Date(time).toISOString() }] : [];
  });
  if (!all.length) return null;
  const recent = all.filter(({ publishedOn }) => Date.parse(publishedOn) > now.getTime() - NEWEST_DAYS * DAY && Date.parse(publishedOn) <= now.getTime() + DAY);
  return recent.sort((a, b) => b.publishedOn.localeCompare(a.publishedOn)).slice(0, MOST);
}

/** Leaves out what is already there, by its mark or by its title, and what stands in the list twice. */
export function onlyNew(headlines: Headline[], known: { guid?: string | null; title: string }[]) {
  const [guids, titles] = [new Set(known.map(({ guid }) => guid)), new Set(known.map(({ title }) => plainTitle(title)))];
  return headlines.filter(({ guid, title }) => {
    const plain = plainTitle(title);
    if (guids.has(guid) || titles.has(plain)) return false;
    guids.add(guid);
    titles.add(plain);
    return true;
  });
}

export const WARN_HOURS = 48;
type Source = { active?: boolean | null; checkedAt?: string | null; succeededAt?: string | null; createdAt?: string | null };

/** The last try failed, and there was no good one for two days. */
export function isSilent({ active, checkedAt, succeededAt, createdAt }: Source, now: Date) {
  const since = succeededAt ?? createdAt;
  if (!active || !checkedAt || !since || (succeededAt && succeededAt >= checkedAt)) return false;
  return now.getTime() - Date.parse(since) > WARN_HOURS * 3_600_000;
}
