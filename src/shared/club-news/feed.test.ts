import { describe, expect, it } from 'vitest';
import { isHeadlineLink, isSilent, onlyNew, readFeed } from './feed';

const now = new Date('2027-01-05T12:00:00Z');
const item = ({ title = 'Örnek başlık - Fenerbahce.org', guid = 'a', link = 'https://news.google.com/rss/articles/a?oc=5', day = 'Mon, 04 Jan 2027 10:00:00 GMT', source = 'https://www.fenerbahce.org' } = {}) =>
  `<item><title>${title}</title><link>${link}</link><guid isPermaLink="false">${guid}</guid><pubDate>${day}</pubDate><description>&lt;a&gt;Metin&lt;/a&gt;</description><source url="${source}">Fenerbahce.org</source></item>`;
const read = (...items: string[]) => readFeed(`<rss><channel><title>Liste</title>${items.join('')}</channel></rss>`, now);

describe('headlines of the club', () => {
  it('takes title, day and link, and nothing else', () => expect(read(item())).toEqual([{ guid: 'a', title: 'Örnek başlık', link: 'https://news.google.com/rss/articles/a?oc=5', publishedOn: '2027-01-04T10:00:00.000Z' }]));
  it('reads signs written in code, once', () => expect(read(item({ title: 'A &amp; B &#8217; &amp;lt;b&gt;' }))![0].title).toBe('A & B ’ &lt;b>'));
  it('reads text between CDATA marks', () => expect(read(item({ title: '<![CDATA[A & B]]>' }))![0].title).toBe('A & B'));
  it('puts the newest first and leaves out the old ones', () => {
    expect(read(item({ guid: '1' }), item({ guid: '2', day: 'Tue, 05 Jan 2027 08:00:00 GMT' }), item({ guid: '3', day: 'Mon, 21 Dec 2026 08:00:00 GMT' }))!.map(({ guid }) => guid)).toEqual(['2', '1']);
  });
  it.each([['another site', { source: 'https://fenerbahce.org.example.com' }], ['a strange link', { link: 'javascript:alert(1)' }], ['a link without lock', { link: 'http://www.fenerbahce.org/a' }], ['no day', { day: 'dün' }], ['no title', { title: '' }]])('leaves out an item with %s', (_, change) => {
    expect(read(item({ guid: 'good' }), item(change))!.map(({ guid }) => guid)).toEqual(['good']);
  });
  it.each(['', '<html>Just a moment...</html>', '<rss><channel></channel></rss>'])('says when this is no list: %j', (text) => expect(readFeed(text, now)).toBeNull());
  it('is not a failure when everything is old', () => expect(read(item({ day: 'Mon, 02 Nov 2026 08:00:00 GMT' }))).toEqual([]));

  it('leaves out doubles', () => {
    const headline = (guid: string, title: string) => ({ guid, title, link: '', publishedOn: '' });
    const all = [headline('1', 'İyi ki varsın!'), headline('2', 'iyi ki varsın'), headline('3', 'Bilinen'), headline('4', 'Başka'), headline('5', 'Yeni')];
    expect(onlyNew(all, [{ guid: '4', title: 'Eski adı' }, { guid: null, title: 'BİLİNEN' }]).map(({ guid }) => guid)).toEqual(['1', '5']);
  });
  it('knows which links are allowed', () => expect(['https://fenerbahce.org/a', 'https://www.fenerbahce.org/a', 'https://news.google.com/a', 'https://nefenerbahce.org/a', 'https://example.com'].map(isHeadlineLink)).toEqual([true, true, true, false, false]));
});

it.each([
  ['switched off', { active: false, checkedAt: '2027-01-05T10:00Z', succeededAt: '2027-01-01T10:00Z' }, false],
  ['last try went well', { active: true, checkedAt: '2027-01-01T10:00:00Z', succeededAt: '2027-01-01T10:00:02Z' }, false],
  ['failing for a day', { active: true, checkedAt: '2027-01-05T10:00:00Z', succeededAt: '2027-01-04T10:00:00Z' }, false],
  ['failing for three days', { active: true, checkedAt: '2027-01-05T10:00:00Z', succeededAt: '2027-01-02T10:00:00Z' }, true],
  ['never worked', { active: true, checkedAt: '2027-01-05T10:00:00Z', createdAt: '2027-01-02T10:00:00Z' }, true],
])('warns only when needed: %s', (_, source, warns) => expect(isSilent(source, now)).toBe(warns));
