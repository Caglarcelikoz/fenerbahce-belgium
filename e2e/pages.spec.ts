import { type Browser, expect, type Page, test } from '@playwright/test';
import sharp from 'sharp';
import { seedEditor } from '../src/seed/data';
import { database, portal, signIn } from './portal';

// Done as the content editor, who may not change the menus themselves.

const api = (page: Page, path: string, method = 'GET', data?: object) => page.request.fetch(`${portal}/api/${path}`, { method, headers: { origin: portal }, data });
const words = (...children: object[]) => ({ root: { type: 'root', version: 1, direction: 'ltr', format: '', indent: 0, children } });
const line = (text: string) => ({ type: 'paragraph', version: 1, direction: 'ltr', format: '', indent: 0, textFormat: 0, children: [{ type: 'text', version: 1, text, format: 0, detail: 0, mode: 'normal', style: '' }] });
const visitor = async (browser: Browser) => (await browser.newContext()).newPage();
type Saved = { id: number; address: string; menu: string };

async function save(page: Page, path: string, method: string, data: object) {
  const answer = await api(page, path, method, data);
  expect(answer.ok(), await answer.text()).toBe(true);
  return (await answer.json()).doc as Saved;
}
async function refused(page: Page, path: string, method: string, data?: object) {
  const answer = await api(page, path, method, data);
  expect(answer.status()).toBe(400);
  return answer.text();
}
async function upload(page: Page, collection: string, name: string, mimeType: string, buffer: Buffer, data: object) {
  return page.request.post(`${portal}/api/${collection}?locale=tr`, { headers: { origin: portal }, multipart: { file: { name, mimeType, buffer }, _payload: JSON.stringify(data) } });
}

test('the board makes a page, puts it in a menu, and old links keep working', async ({ page, browser }) => {
  await signIn(page, seedEditor);
  const reader = await visitor(browser);
  await page.goto(`${portal}/cms/collections/pages/create?locale=tr`, { waitUntil: 'networkidle' });
  await page.locator('#field-title').fill('Gönüllü ol');
  await page.locator('[contenteditable=true]').first().click();
  await page.keyboard.type('Maç gecelerinde yardım et');
  for (const [field, choice] of [['state', 'Yayında'], ['menu', 'Alt menü']]) {
    await page.locator(`#field-${field} .rs__control`).click();
    await page.locator('.rs__option', { hasText: choice }).click();
  }
  await page.getByRole('button', { name: 'Kaydet' }).click();
  await expect(page).toHaveURL(/\/pages\/\d+/);
  const id = Number(/pages\/(\d+)/.exec(page.url())![1]);
  await expect(page.locator('#field-address')).toHaveValue('gonullu-ol');

  const inFooter = reader.locator('footer').getByRole('link', { name: 'Gönüllü ol' });
  await expect.poll(async () => (await reader.goto('/tr/sayfa/gonullu-ol'))!.status()).toBe(200);
  await expect(reader.getByRole('heading', { level: 1 })).toHaveText('Gönüllü ol');
  await expect(reader.locator('meta[name=description]')).toHaveAttribute('content', 'Maç gecelerinde yardım et');
  await expect(inFooter).toHaveAttribute('href', '/tr/sayfa/gonullu-ol');

  await page.locator('#field-address').fill('Gönüllüler');
  const saved = page.waitForResponse((answer) => answer.request().method() === 'PATCH');
  await page.getByRole('button', { name: 'Kaydet' }).click();
  expect((await saved).status()).toBe(200);
  const moved = await reader.request.get('/tr/sayfa/gonullu-ol', { maxRedirects: 0 });
  expect([moved.status(), moved.headers().location]).toEqual([308, '/tr/sayfa/gonulluler']);
  await reader.goto('/tr');
  await expect(inFooter).toHaveAttribute('href', '/tr/sayfa/gonulluler');

  // Another menu, and then another save: the choice stays as it was made.
  const choice = page.locator('#field-menu');
  for (const change of [async () => { await choice.locator('.rs__control').click(); await page.locator('.rs__option', { hasText: 'Hayır' }).click(); }, () => page.locator('#field-title').fill('Gönüllü ol!')]) {
    await change();
    const answer = page.waitForResponse((one) => one.request().method() === 'PATCH');
    await page.getByRole('button', { name: 'Kaydet' }).click();
    expect((await answer).status()).toBe(200);
    await expect(page.getByRole('button', { name: 'Kaydet' })).toBeDisabled();
    await page.waitForLoadState('networkidle');
    await expect(choice).toContainText('Hayır');
    await reader.goto('/tr');
    await expect(inFooter).toHaveCount(0);
  }
  await save(page, `pages/${id}?locale=tr`, 'PATCH', { title: 'Gönüllü ol', menu: 'footer' });

  // A translation made later names the link. Before that the Turkish name stands there.
  await save(page, `pages/${id}?locale=nl`, 'PATCH', { title: 'Word vrijwilliger' });
  await reader.goto('/nl');
  await expect(reader.locator('footer').getByRole('link', { name: 'Word vrijwilliger' })).toHaveAttribute('href', '/nl/sayfa/gonulluler');

  // As a draft it is gone from the menu too. In the menu it cannot be removed.
  await save(page, `pages/${id}?locale=tr`, 'PATCH', { state: 'draft' });
  await reader.goto('/tr');
  await expect(inFooter).toHaveCount(0);
  expect((await reader.goto('/tr/sayfa/gonulluler'))!.status()).toBe(404);
  expect(await refused(page, `pages/${id}`, 'DELETE')).toContain('menüde duruyor (Alt menü)');
  expect((await save(page, `pages/${id}?locale=tr`, 'PATCH', { menu: 'none' })).menu).toBe('none');
  expect((await api(page, `pages/${id}`, 'DELETE')).status()).toBe(200);
  expect(database("SELECT count(*) FROM menus_footer WHERE link LIKE '%gonullu%'")).toBe('0');
});

test('no page takes an address that another has or had', async ({ page }) => {
  await signIn(page, seedEditor);
  const made = [await save(page, 'pages?locale=tr', 'POST', { title: 'Yaz kampı' }), await save(page, 'pages?locale=tr', 'POST', { title: 'Yaz kampı' })];
  expect(made.map(({ address }) => address)).toEqual(['yaz-kampi', 'yaz-kampi-2']);
  await save(page, `pages/${made[0].id}?locale=tr`, 'PATCH', { address: 'kamp' });
  expect((await save(page, `pages/${made[1].id}?locale=tr`, 'PATCH', { address: 'yaz-kampi' })).address).not.toBe('yaz-kampi');
  expect((await save(page, `pages/${made[0].id}?locale=tr`, 'PATCH', { address: 'yaz-kampi' })).address).toBe('yaz-kampi'); // its own old one
  for (const { id } of made) await api(page, `pages/${id}`, 'DELETE');
});

test('about us tells the story, and the bylaws open as a PDF', async ({ page }) => {
  await page.goto('/tr/sayfa/hakkimizda');
  await expect(page.locator('main ol > li')).toHaveCount(3);
  await expect(page.locator('main ol > li').nth(1)).toContainText('Meydanlar sarı lacivert');
  await page.goto('/nl/sayfa/hakkimizda');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Over ons');
  await expect(page.getByRole('heading', { name: 'Eén tafel, zeven mensen' })).toBeVisible();
  await page.goto('/nl/sayfa/tuzuk');
  await expect(page.locator('main').getByText(/nog niet vertaald/)).toBeVisible();
  const pdf = await page.request.get((await page.getByRole('link', { name: 'Örnek tüzük (PDF)' }).getAttribute('href'))!);
  expect([pdf.status(), pdf.headers()['content-type']]).toEqual([200, 'application/pdf']);
  for (const address of ['yonetim-kurulu', 'yok', 'HAKKIMIZDA']) expect((await page.goto(`/tr/sayfa/${address}`))!.status(), address).toBe(404);
});

test('a photo or document in use says where, and cannot be removed', async ({ page }) => {
  await signIn(page, seedEditor);
  const buffer = await sharp({ create: { width: 900, height: 600, channels: 3, background: '#FFD400' } }).jpeg().toBuffer();
  const photo = (await (await upload(page, 'photos', 'deneme.jpg', 'image/jpeg', buffer, { alt: 'Deneme' })).json()).doc as Saved;
  const inText = { type: 'upload', version: 3, format: '', relationTo: 'photos', value: photo.id, id: 'a'.repeat(24), fields: {} };
  const own = await save(page, 'pages?locale=tr', 'POST', { title: 'Fotoğraflı sayfa', body: words(line('Metin')) });
  await save(page, `pages/${own.id}?locale=fr`, 'PATCH', { title: 'Page', body: words(inText) }); // only in French
  expect(await refused(page, `photos/${photo.id}`, 'DELETE')).toContain('Sayfa “Fotoğraflı sayfa”');
  await page.goto(`${portal}/cms/collections/photos/${photo.id}?locale=tr`);
  await expect(page.locator('.uses').getByRole('link', { name: 'Fotoğraflı sayfa' })).toHaveAttribute('href', `/cms/collections/pages/${own.id}`);
  await api(page, `pages/${own.id}`, 'DELETE');
  expect((await api(page, `photos/${photo.id}`, 'DELETE')).status()).toBe(200);

  const bylaws = database('SELECT documents_id FROM pages_rels LIMIT 1');
  expect(await refused(page, `documents/${bylaws}`, 'DELETE')).toContain('Sayfa “Tüzük”');
  const wrong = await upload(page, 'documents', 'sahte.pdf', 'application/pdf', buffer, { name: 'Sahte' });
  expect(wrong.status()).toBe(400);
});

test('a photo with a child needs the permission of a parent', async ({ page }) => {
  await signIn(page, seedEditor);
  const buffer = await sharp({ create: { width: 600, height: 600, channels: 3, background: '#07132F' } }).jpeg().toBuffer();
  const refusal = await upload(page, 'photos', 'cocuk.jpg', 'image/jpeg', buffer, { alt: 'Çocuk', people: 'children' });
  expect([refusal.status(), await refusal.text()]).toEqual([400, expect.stringContaining('velisinin izni')]);
  const allowed = await upload(page, 'photos', 'cocuk.jpg', 'image/jpeg', buffer, { alt: 'Çocuk', people: 'children', consent: true, consentNote: 'Örnek' });
  expect(allowed.status()).toBe(201);
  const { id } = (await allowed.json()).doc as Saved;
  expect(await refused(page, `photos/${id}?locale=tr`, 'PATCH', { consent: false })).toContain('velisinin izni');
  await api(page, `photos/${id}`, 'DELETE');
});
