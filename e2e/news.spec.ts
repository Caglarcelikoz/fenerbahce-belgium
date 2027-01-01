import { randomBytes } from 'node:crypto';
import { readdirSync } from 'node:fs';
import { type APIResponse, type Browser, expect, type Page, test } from '@playwright/test';
import sharp from 'sharp';
import { seedEditor } from '../src/seed/data';
import { database, portal, signIn } from './portal';

// Everything here is done as the content editor, who may do this and nothing outside content.

const site = 'http://localhost:3101';
const api = (page: Page, path: string, method = 'GET', data?: object) => page.request.fetch(`${portal}/api/${path}`, { method, headers: { origin: portal }, data });
const words = (text: string, style = '') => ({ root: { type: 'root', version: 1, direction: 'ltr', format: '', indent: 0, children: [{ type: 'paragraph', version: 1, direction: 'ltr', format: 'right', indent: 3, textFormat: 0, textStyle: '', children: [{ type: 'text', version: 1, text, format: 0, detail: 0, mode: 'normal', style }] }] } });
const visitor = async (browser: Browser) => (await browser.newContext()).newPage();
const mistake = async (answer: APIResponse) => { expect(answer.status()).toBe(400); return JSON.stringify(await answer.json()); };

async function save(page: Page, path: string, method: string, data: object) {
  const answer = await api(page, path, method, data);
  expect(answer.ok(), await answer.text()).toBe(true);
  return (await answer.json()).doc as { id: number };
}

test('a photo of more than 10 MB from a phone goes up, and visitors get a small one that stays cached', async ({ page }) => {
  await signIn(page, seedEditor);
  const [width, height] = [3600, 4800];
  const buffer = await sharp(randomBytes(width * height * 3), { raw: { width, height, channels: 3 } }).jpeg({ quality: 80 }).withExif({ IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '50/1 51/1 0/1' } }).toBuffer();
  expect(buffer.length).toBeGreaterThan(10_000_000);
  await page.goto(`${portal}/cms/collections/photos/create?locale=tr`, { waitUntil: 'networkidle' });
  await page.locator('input[type=file]').setInputFiles({ name: 'telefon.jpg', mimeType: 'image/jpeg', buffer });
  await expect(page.getByRole('button', { name: 'Kaydet' })).toBeDisabled(); // until the photo is small enough
  await page.getByRole('button', { name: 'Kaydet' }).click();
  await expect(page.getByText('Fotoğrafta ne göründüğünü kısaca yaz.').first()).toBeVisible({ timeout: 30_000 });
  await page.locator('#field-alt').fill('Lokalde maç izleyen taraftarlar');
  const sent = page.waitForRequest((request) => request.method() === 'POST' && request.url().includes('/api/photos'));
  await page.getByRole('button', { name: 'Kaydet' }).click();
  expect(Number((await (await sent).allHeaders())['content-length'])).toBeLessThan(4_500_000); // what the host accepts
  await expect(page).toHaveURL(/\/photos\/\d+/, { timeout: 30_000 });

  const id = page.url().match(/photos\/(\d+)/)![1];
  // The part that stays in view is chosen on the photo.
  await page.getByRole('button', { name: 'Görüntüyü Düzenle' }).click();
  await page.locator('.edit-upload__input', { hasText: 'X %' }).locator('input').fill('20');
  await page.getByRole('button', { name: 'Değişiklikleri Uygula' }).click();
  await page.getByRole('button', { name: 'Kaydet' }).click();
  await expect.poll(async () => (await (await api(page, `photos/${id}`)).json()).focalX).toBe(20);
  const doc = await (await api(page, `photos/${id}`)).json();
  const small = await fetch(doc.url.replace('-1600.', '-480.'));
  expect(small.headers.get('content-type')).toBe('image/webp');
  expect(small.headers.get('cache-control')).toContain('max-age=31536000');
  const { width: shown, exif } = await sharp(Buffer.from(await small.arrayBuffer())).metadata();
  expect([shown, exif]).toEqual([480, undefined]);

  // Removed in the CMS is removed from storage.
  expect((await api(page, `photos/${id}`, 'DELETE')).status()).toBe(200);
  await expect.poll(() => readdirSync('.files/4101/public/photos').some((name) => name.startsWith(doc.key))).toBe(false);
});

test('news written in the editor appears on the site when it is published, and leaves again', async ({ page, browser }) => {
  await signIn(page, seedEditor);
  const reader = await visitor(browser);
  await page.goto(`${portal}/cms/collections/news/create?locale=tr`, { waitUntil: 'networkidle' });
  await page.locator('#field-title').fill('Çay saati başlıyor');
  const text = page.locator('[contenteditable=true]').first();
  await text.click();
  await page.keyboard.type('Her cumartesi ');
  await page.locator('.fixed-toolbar [data-button-key=bold]').click();
  await page.keyboard.type('saat üçte');
  await page.getByRole('button', { name: 'Kaydet' }).click();
  await expect(page).toHaveURL(/\/news\/\d+/);
  const id = Number(page.url().match(/news\/(\d+)/)![1]);
  expect((await reader.goto(`/tr/haber/${id}`))!.status()).toBe(404); // a draft

  const [preview] = await Promise.all([page.waitForEvent('popup'), page.locator('#preview-button, .preview-btn').first().click()]);
  await expect(preview.getByRole('heading', { level: 1 })).toHaveText('Çay saati başlıyor');
  await expect(preview.getByText('ziyaretçiler görmez')).toBeVisible();
  await expect(preview.locator('meta[name=robots]')).toHaveAttribute('content', /noindex/);
  expect((await reader.goto(preview.url().replace(/.$/, (last) => (last === 'A' ? 'B' : 'A'))))!.status()).toBe(404);

  await page.locator('#field-state .rs__control').click();
  await page.locator('.rs__option', { hasText: 'Yayında' }).click();
  await page.getByRole('button', { name: 'Kaydet' }).click();
  await expect.poll(async () => (await reader.goto(`/tr/haber/${id}`))!.status()).toBe(200);
  await expect(reader).toHaveURL(`/tr/haber/${id}-cay-saati-basliyor`);
  await expect(reader.locator('article strong')).toHaveText('saat üçte');
  await expect(reader.getByRole('link', { name: 'WhatsApp’ta paylaş' })).toHaveAttribute('href', `https://wa.me/?text=${encodeURIComponent(`Çay saati başlıyor\n${site}/tr/haber/${id}-cay-saati-basliyor`)}`);
  await expect(reader.locator('meta[name=description]')).toHaveAttribute('content', 'Her cumartesi saat üçte');
  await reader.goto('/tr/haberler');
  await expect(reader.getByRole('link', { name: 'Çay saati başlıyor' })).toBeVisible();

  // Planned for later, and taken back: both leave the list and the address.
  for (const change of [{ publishOn: new Date(Date.now() + 86_400_000).toISOString() }, { publishOn: new Date(0).toISOString(), state: 'draft' }]) {
    await save(page, `news/${id}?locale=tr`, 'PATCH', change);
    expect((await reader.goto(`/tr/haber/${id}`))!.status()).toBe(404);
    await reader.goto('/tr/haberler');
    await expect(reader.getByRole('link', { name: 'Çay saati başlıyor' })).toHaveCount(0);
  }
  await api(page, `news/${id}`, 'DELETE');
});

test('planned news appears by itself when its time comes', async ({ page, browser }) => {
  test.setTimeout(60_000);
  await signIn(page, seedEditor);
  const reader = await visitor(browser);
  const { id } = await save(page, 'news?locale=tr', 'POST', { title: 'Zamanı gelince', body: words('Bekleyen haber'), state: 'published', publishOn: new Date(Date.now() + 3_600_000).toISOString() });
  expect((await reader.goto(`/tr/haber/${id}`))!.status()).toBe(404);
  database(`UPDATE news SET publish_on = now() - interval '1 second' WHERE id = ${id}`); // time passes, nobody saves
  await expect.poll(async () => (await reader.goto(`/tr/haber/${id}`))!.status(), { timeout: 30_000 }).toBe(200);
  await api(page, `news/${id}`, 'DELETE');
});

test('each language is published by itself, after Turkish, and never overwrites another', async ({ page, browser }) => {
  await signIn(page, seedEditor);
  const reader = await visitor(browser);
  expect(await mistake(await api(page, 'news?locale=tr', 'POST', { title: 'Metinsiz', state: 'published' }))).toContain('başlığı ve metni yaz');
  const { id } = await save(page, 'news?locale=tr', 'POST', { title: 'Türkçe başlık', body: words('Türkçe metin', 'color: red; font-size: 40px') });
  expect(await mistake(await api(page, `news/${id}?locale=nl`, 'PATCH', { title: 'Titel', body: words('Tekst'), state: 'published' }))).toContain('Önce Türkçe metni yayınla');
  await save(page, `news/${id}?locale=tr`, 'PATCH', { state: 'published' });
  await save(page, `news/${id}?locale=nl`, 'PATCH', { title: 'Titel', body: words('Tekst') });

  await reader.goto(`/nl/haber/${id}`);
  await expect(reader.getByText('Türkçe metin')).toBeVisible(); // the translation is a draft
  await expect(reader.locator('main').getByText(/nog niet vertaald/)).toBeVisible();
  await expect(reader.locator('link[rel=canonical]')).toHaveAttribute('href', `${site}/tr/haber/${id}-turkce-baslik`);
  // Nothing of pasted colours, sizes or alignment is left.
  expect(await reader.locator('article p', { hasText: 'Türkçe metin' }).evaluate((text) => text.outerHTML)).toBe('<p>Türkçe metin</p>');

  await save(page, `news/${id}?locale=nl`, 'PATCH', { state: 'published' });
  await reader.goto(`/nl/haber/${id}`);
  await expect(reader.getByRole('heading', { level: 1 })).toHaveText('Titel');
  await reader.goto(`/tr/haber/${id}`);
  await expect(reader.getByRole('heading', { level: 1 })).toHaveText('Türkçe başlık');
  await api(page, `news/${id}`, 'DELETE');
});

test('an article shows its parts, and asks nothing from YouTube before a click', async ({ page }) => {
  const asked: string[] = [];
  await page.route(/youtube/, (route) => { asked.push(route.request().url()); return route.fulfill({ contentType: 'text/html', body: 'video' }); });
  await page.goto('/tr/haberler');
  await expect(page.getByText('Kadıköy yolculuğu için kayıtlar')).toHaveCount(0);
  await expect(page.getByText('Yaz buluşması')).toHaveCount(0);
  await page.getByRole('link', { name: 'Derbi gecesinde lokal doldu taştı' }).click();
  const article = page.locator('article');
  await expect(article.getByRole('img', { name: 'Sarı lacivert atkılar' })).toHaveJSProperty('complete', true);
  expect(await article.getByRole('img', { name: 'Sarı lacivert atkılar' }).evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
  await expect(article.getByRole('columnheader')).toHaveText(['Maç', 'Gün', 'Yer']);
  await expect(article.getByRole('figure')).toContainText('Salonun girişi');
  await expect(article.getByRole('link', { name: 'Üye ol' })).toHaveAttribute('href', '/tr/uye-ol');
  await expect(article.getByRole('heading')).toHaveText(['Derbi gecesinde lokal doldu taştı', 'Gecenin programı', 'Sıradaki maçlar']);
  await page.waitForLoadState('networkidle');
  expect(asked).toEqual([]);
  await article.getByRole('button', { name: /Videoyu oynat/ }).click();
  await expect.poll(() => asked.length).toBe(1);
  expect(asked[0]).toContain('https://www.youtube-nocookie.com/embed/');
});

test('without rights on content nothing of news can be read or changed', async ({ page, browser }) => {
  const reader = await visitor(browser);
  for (const path of ['news', 'photos', 'pages', 'documents']) expect((await api(reader, path)).status()).toBe(403);
  await signIn(page, seedEditor);
  database(`DELETE FROM role_levels; INSERT INTO role_levels (levels) VALUES ('{"content-editor":{"members":"edit","content":"none"}}')`);
  try {
    for (const path of ['news', 'photos', 'pages', 'documents']) expect([(await api(page, path)).status(), (await api(page, path, 'POST', { title: 'x' })).status()]).toEqual([403, 403]);
  } finally {
    database('DELETE FROM role_levels');
  }
});
