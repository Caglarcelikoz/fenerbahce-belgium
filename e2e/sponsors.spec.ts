import { expect, type Page, test } from '@playwright/test';
import { secondBoardUser, seedEditor } from '../src/seed/data';
import { database, pick, portal, signIn } from './portal';

const site = 'http://localhost:3101';
const api = (page: Page, path: string, method = 'GET', data?: object) => page.request.fetch(`${portal}/api/${path}`, { method, headers: { origin: portal }, data });
const idOf = (name: string) => database(`SELECT id FROM sponsors WHERE name = '${name}'`);

test('visitors see the sponsors on the board and in the grid, with their benefits', async ({ page }) => {
  await page.goto(`${site}/tr/avantajlar`);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Üye kartın burada geçiyor');
  await expect(page.locator('li', { hasText: '%10' })).toContainText('Örnek Fırın');
  const grid = page.getByRole('region', { name: 'Bu formayı onlar da taşıyor' });
  await expect(grid.getByRole('link', { name: 'Örnek Fırın' })).toHaveAttribute('href', 'https://example.com');
  const logo = grid.getByRole('link', { name: 'Örnek Fırın' }).getByRole('img');
  await logo.scrollIntoViewIfNeeded();
  await expect.poll(() => logo.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
  expect(await logo.getAttribute('src')).toMatch(/\.webp$/); // never the SVG itself
  await expect(grid.getByRole('link', { name: 'Deneme Optik' })).toHaveText('Deneme Optik'); // no logo, so the name (D8)

  const board = grid.locator('.animate-board');
  await grid.getByRole('button', { name: 'Panoyu durdur' }).click();
  await expect(board).toHaveCSS('animation-play-state', 'paused');
  await expect(grid.getByRole('button', { name: 'Panoyu oynat' })).toBeVisible();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(board).toHaveCSS('animation-name', 'none');

  await page.goto(`${site}/nl/avantajlar`);
  await expect(page.locator('li', { hasText: '10%' })).toContainText('Op het weekendontbijt');
  const source = await page.content();
  for (const amount of ['750', '1000', 'Panoda logo']) expect(source).not.toContain(`>${amount}`);
});

test('an editor manages sponsors and benefits, and never sees an amount', async ({ page }) => {
  await signIn(page, seedEditor);
  const evil = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 80"><rect width="200" height="80" fill="#07132F"/></svg>`;
  await page.goto(`${portal}/cms/collections/photos/create?locale=tr`, { waitUntil: 'networkidle' });
  await page.locator('input[type=file]').setInputFiles({ name: 'logo.svg', mimeType: 'image/svg+xml', buffer: Buffer.from(evil) });
  await page.locator('#field-alt').fill('Yeni Firma logosu');
  await page.getByRole('button', { name: 'Kaydet' }).click();
  await expect(page).toHaveURL(/\/photos\/\d+/, { timeout: 30_000 });
  const logo = Number(/photos\/(\d+)/.exec(page.url())![1]);
  const saved = await (await api(page, `photos/${logo}`)).json();
  expect((await fetch(saved.url)).headers.get('content-type')).toBe('image/webp');
  expect(saved.width).toBeGreaterThan(900); // a small drawing stays sharp

  // A script in a drawing is refused or drawn without it, but never kept.
  const unsafe = await page.request.post(`${portal}/api/photos`, { headers: { origin: portal }, multipart: { file: { name: 'kotu.svg', mimeType: 'image/svg+xml', buffer: Buffer.from(evil.replace('</svg>', '<script>alert(1)</script></svg>')) }, _payload: JSON.stringify({ alt: 'Kötü', people: 'none' }) } });
  if (unsafe.ok()) expect((await fetch((await unsafe.json()).doc.url)).headers.get('content-type')).toBe('image/webp');

  for (const link of ['http://example.com', 'javascript:alert(1)', '/haberler']) expect((await api(page, 'sponsors?locale=tr', 'POST', { name: 'X', sector: 'Y', link })).status(), link).toBe(400);
  const made = await (await api(page, 'sponsors?locale=tr', 'POST', { name: 'Yeni Firma', sector: 'Deneme', logo, link: 'https://example.org', position: 5 })).json();
  const { doc: benefit } = await (await api(page, 'benefits?locale=tr', 'POST', { sponsor: made.doc.id, big: '%99', text: 'Deneme avantajı', position: 1 })).json();
  await page.goto(`${site}/tr/avantajlar`);
  await expect(page.getByRole('region').getByRole('link').nth(1)).toHaveAccessibleName('Yeni Firma'); // after the mail button, in its order
  await expect(page.getByText('Deneme avantajı')).toBeVisible();

  expect((await api(page, `photos/${logo}`, 'DELETE')).status()).toBe(400); // in use
  expect((await api(page, `sponsors/${made.doc.id}`, 'DELETE')).status()).toBe(400); // has a benefit
  expect((await api(page, `benefits/${benefit.id}?locale=tr`, 'PATCH', { visible: false })).ok()).toBe(true);
  await page.reload();
  await expect(page.getByText('Deneme avantajı')).toHaveCount(0);
  expect((await api(page, `benefits/${benefit.id}?locale=tr`, 'PATCH', { visible: true })).ok()).toBe(true);
  expect((await api(page, `sponsors/${made.doc.id}?locale=tr`, 'PATCH', { visible: false })).ok()).toBe(true);
  await page.reload();
  await expect(page.getByText('Yeni Firma')).toHaveCount(0);
  await expect(page.getByText('Deneme avantajı')).toHaveCount(0); // goes with its sponsor

  // The money: not on a page, not through the API, not inside a sponsor.
  await page.goto(`${portal}/aidat/sponsorlar`);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Sayfa bulunamadı');
  for (const [path, method] of [['sponsor-contributions', 'GET'], ['sponsor-contributions/1', 'GET'], ['sponsor-contributions', 'POST'], ['sponsor-contributions/1', 'PATCH'], ['sponsor-contributions/1', 'DELETE']]) expect((await api(page, path, method, method === 'GET' ? undefined : { amount: 1 })).status(), `${method} ${path}`).toBe(403);
  expect(await (await api(page, 'sponsors?depth=3&limit=100')).text()).not.toMatch(/amount|Panoda logo/);

  for (const path of [`benefits/${benefit.id}`, `sponsors/${made.doc.id}`, `photos/${logo}`]) expect((await api(page, path, 'DELETE')).ok(), path).toBe(true);
});

test('the board keeps what sponsors promised and paid', async ({ page }) => {
  const year = new Date().getFullYear() - 1;
  await signIn(page);
  await page.goto(`${portal}/aidat/sponsorlar`);
  await expect(page.getByText('Söz verilen 1.550 € · Beklenen 750 € · İptal 1.000 €')).toBeVisible();
  await page.getByText('Yeni sponsor ödemesi').click();
  const form = page.locator('details', { hasText: 'Yeni sponsor ödemesi' });
  await form.getByRole('button', { name: 'Kaydet' }).click();
  await expect(form.getByText('Bir sponsor seç.')).toBeVisible();
  await pick(form, 'sponsor', idOf('Lale Deneme'));
  await form.getByLabel('Yıl').fill(String(year));
  await form.getByLabel('Tutar').fill('1.000');
  await pick(form, 'state', 'paid');
  await form.getByRole('button', { name: 'Kaydet' }).click();
  await expect(form.getByText('Tutarı 500 veya 500,50 gibi yaz.')).toBeVisible();
  await expect(form.getByText('Ödeme tarihini seç.')).toBeVisible();
  await form.getByLabel('Tutar').fill('250,50');
  await form.getByLabel('Ödeme tarihi').fill(`${year}-06-01`);
  await form.getByRole('button', { name: 'Kaydet' }).click();
  await expect(page.getByText(`01.06.${year} tarihinde ödendi`)).toBeVisible();

  // Turns out it was cancelled.
  const row = page.locator('li', { hasText: `01.06.${year}` });
  await row.getByText('Değiştir').click();
  await pick(row, 'state', 'cancelled');
  await row.getByRole('button', { name: 'Kaydet' }).click();
  await expect(page.getByText('Söz verilen 0 € · Beklenen 0 € · İptal 250,50 €')).toBeVisible();
  expect(database(`SELECT state, paid_on IS NULL FROM sponsor_contributions WHERE year = ${year}`)).toBe('cancelled|t');
  expect(database(`SELECT string_agg(action::text, ',' ORDER BY id) FROM log_entries WHERE collection = 'sponsor-contributions' AND record = (SELECT id::text FROM sponsor_contributions WHERE year = ${year}) AND by_id IS NOT NULL`)).toBe('created,changed');
  expect((await api(page, `sponsors/${idOf('Lale Deneme')}`, 'DELETE')).status()).toBe(400); // has money history
  database(`DELETE FROM sponsor_contributions WHERE year = ${year}`);
});

test('a board member sees the amounts but cannot change them', async ({ page }) => {
  await signIn(page, secondBoardUser);
  await page.goto(`${portal}/aidat/sponsorlar`);
  await expect(page.getByText('Örnek Fırın')).toBeVisible();
  await expect(page.getByText('Değiştir')).toHaveCount(0);
  await expect(page.getByText('Yeni sponsor ödemesi')).toHaveCount(0);
  expect((await api(page, 'sponsor-contributions', 'POST', { amount: 1 })).status()).toBe(403);
});
