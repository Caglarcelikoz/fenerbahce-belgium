import { createServer, type Server } from 'node:http';
import { expect, type Page, test } from '@playwright/test';
import { seedEditor } from '../src/seed/data';
import { database, portal, signIn } from './portal';

const site = 'http://localhost:3101';
const api = (page: Page, path: string, method = 'GET', data?: object) => page.request.fetch(`${portal}/api/${path}`, { method, headers: { origin: portal }, data });
const hourly = async (page: Page) => expect((await page.request.get(`${portal}/api/hourly`, { headers: { authorization: 'Bearer only-for-tests' } })).status()).toBe(204);
const nextDay = () => database(`UPDATE club_news_source SET checked_at = checked_at - interval '1 day', succeeded_at = succeeded_at - interval '1 day'`);

// Stands in for the real source, which the tests never ask.
let source: Server;
let asked = 0;
let answer = { status: 200, text: '' };
const list = (...items: [title: string, daysAgo: number][]) => `<rss><channel>${items.map(([title, days]) => `<item><title>${title} - Fenerbahce.org</title><link>https://news.google.com/rss/articles/${encodeURIComponent(title)}</link><guid>${title}</guid><pubDate>${new Date(Date.now() - days * 86_400_000).toUTCString()}</pubDate><source url="https://www.fenerbahce.org">Fenerbahce.org</source></item>`).join('')}</channel></rss>`;

test.beforeAll(async () => {
  source = createServer((_, response) => { asked++; response.writeHead(answer.status).end(answer.text); });
  await new Promise<void>((ready) => source.listen(3199, 'localhost', ready));
  database(`UPDATE club_news_source SET checked_at = NULL, succeeded_at = NULL`);
});
test.afterAll(async () => {
  await new Promise((done) => source.close(done));
  database(`DELETE FROM club_news WHERE title LIKE 'Deneme%'; UPDATE club_news_source SET active = true, checked_at = now(), succeeded_at = now()`);
});

test('once a day headlines come in, each of them once, and they stay when the source fails', async ({ page }) => {
  answer = { status: 200, text: list(['Deneme bir', 0], ['DENEME BİR!', 0], ['Deneme eski', 40]) };
  await Promise.all([hourly(page), hourly(page)]);
  await hourly(page);
  expect(asked).toBe(1);
  expect(database(`SELECT string_agg(title, ',') FROM club_news WHERE title ILIKE 'deneme%'`)).toBe('Deneme bir');

  await page.goto(`${site}/tr/haberler`);
  const block = page.getByRole('region', { name: 'Kulüpten' });
  await expect(block.getByRole('link').first()).toContainText('yeni sezon formaları'); // featured
  await expect(block.getByRole('link', { name: 'Deneme bir' })).toHaveAttribute('href', /^https:\/\/news\.google\.com\//);
  await page.goto(`${site}/nl/haberler`);
  await expect(page.getByRole('region', { name: 'Van de club' })).toContainText('in het Turks');

  nextDay();
  answer = { status: 200, text: list(['Deneme bir', 1], ['Deneme iki', 0]) };
  await hourly(page);
  expect(database(`SELECT count(*) FROM club_news WHERE title LIKE 'Deneme%'`)).toBe('2');

  nextDay();
  answer = { status: 503, text: '' };
  await hourly(page);
  await hourly(page);
  expect(asked).toBe(3); // not again within the hour
  await page.goto(`${site}/tr/haberler`);
  await expect(page.getByRole('link', { name: 'Deneme iki' })).toBeVisible();

  await signIn(page);
  const warning = page.getByText('48 saatten uzun süredir güncellenemiyor');
  await expect(warning).toHaveCount(0);
  nextDay();
  nextDay();
  database(`UPDATE club_news_source SET checked_at = now()`);
  for (const path of ['/', '/cms', '/cms/collections/club-news']) {
    await page.goto(portal + path);
    await expect(warning, path).toBeVisible();
  }
});

test('an editor features, hides and adds a headline', async ({ page }) => {
  await signIn(page, seedEditor);
  await page.goto(`${portal}/cms/collections/club-news/create`, { waitUntil: 'networkidle' });
  await page.locator('#field-title').fill('Deneme elle');
  await page.locator('#field-link').fill('https://example.com/haber');
  await page.getByRole('button', { name: 'Kaydet' }).click();
  await expect(page.getByText('https://www.fenerbahce.org/ ile başlayan adresi yaz.').first()).toBeVisible();
  await page.locator('#field-link').fill('https://www.fenerbahce.org/haber');
  await page.getByRole('button', { name: 'Kaydet' }).click();
  await expect(page).toHaveURL(/club-news\/\d+/);
  const own = /club-news\/(\d+)/.exec(page.url())![1];
  expect((await api(page, `club-news/${own}`, 'PATCH', { origin: 'source', guid: 'x', featured: true })).ok()).toBe(true);
  expect(database(`SELECT origin, guid IS NULL FROM club_news WHERE id = ${own}`)).toBe('hand|t'); // ours to fill in

  const block = page.getByRole('region', { name: 'Kulüpten' });
  await page.goto(`${site}/tr/haberler`);
  await expect(block.getByRole('link').first()).toContainText('Deneme elle');

  const automatic = database(`SELECT id FROM club_news WHERE guid = 'example-1'`);
  expect((await api(page, `club-news/${automatic}`, 'DELETE')).status()).toBe(400); // it would come back
  expect((await api(page, `club-news/${automatic}`, 'PATCH', { visible: false })).ok()).toBe(true);
  await page.reload();
  await expect(block).not.toContainText('antrenmandan notlar');
  expect((await api(page, `club-news/${automatic}`, 'PATCH', { visible: true })).ok()).toBe(true);
  expect((await api(page, 'globals/club-news-source', 'POST', { active: false })).status()).toBe(403); // not for an editor
  expect((await api(page, `club-news/${own}`, 'DELETE')).ok()).toBe(true);
});

test('one switch stops the source and takes its headlines off the site', async ({ page }) => {
  await signIn(page);
  await page.goto(`${portal}/cms/globals/club-news-source`, { waitUntil: 'networkidle' });
  await page.locator('#field-active').click();
  await page.getByRole('button', { name: 'Kaydet' }).click();
  await expect.poll(() => database('SELECT active FROM club_news_source')).toBe('f');
  const block = page.getByRole('region', { name: 'Kulüpten' });
  await page.goto(`${site}/tr/haberler`);
  await expect(block.getByRole('link')).toHaveCount(1); // added by hand
  const before = asked;
  nextDay();
  await hourly(page);
  expect(asked).toBe(before);
  await page.goto(`${portal}/cms/collections/club-news`);
  await expect(page.getByText('Otomatik güncelleme kapalı.')).toBeVisible();
  expect((await api(page, 'globals/club-news-source', 'POST', { active: true })).ok()).toBe(true);
  await page.goto(`${site}/tr/haberler`);
  await expect(block).toContainText('antrenmandan notlar');
});
