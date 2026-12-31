import { readdirSync } from 'node:fs';
import { type Browser, expect, type Page, test } from '@playwright/test';
import sharp from 'sharp';
import { secondBoardUser, seedEditor } from '../src/seed/data';
import { database, portal, signIn } from './portal';

const storage = 'http://localhost:4101/fenerbahce-belgium-private';
const fresh = async (browser: Browser) => (await browser.newContext()).newPage();
const person = () => database("INSERT INTO members (first_name, last_name, fee_type, account_status) VALUES ('Belge', 'Deneme', 'standard', 'none') RETURNING id").split('\n')[0];
const photo = (width = 3000, height = 4000) => sharp({ create: { width, height, channels: 3, background: '#17603A' } }).jpeg().withExif({ IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '50/1 51/1 0/1' } }).toBuffer();
const upload = async (page: Page, label: string, name: string, mimeType: string, buffer: Buffer) => page.getByLabel(label).setInputFiles({ name, mimeType, buffer });
const actions = (id: string) => database(`SELECT string_agg(action || coalesce(':' || details, ''), ' ' ORDER BY id) FROM log_entries WHERE collection = 'members' AND record = '${id}'`);
const fileName = (id: string, kind: string) => database(`SELECT name FROM private_files WHERE member_id = ${id} AND kind = '${kind}' AND ready`);
const stored = (kind: string) => readdirSync(`.files/4101/private/${kind}`);
/** Like a browser on a page of the portal; without this the session does not count. */
const ask = (page: Page, path: string) => page.request.get(portal + path, { maxRedirects: 0, headers: { 'sec-fetch-site': 'same-origin' } });
/** Where the portal sends the browser, without going there. */
const linkTo = async (page: Page, path: string) => (await ask(page, path)).headers().location;
const plain = async (address: string, method = 'GET') => (await fetch(address, { method })).status;
const pdf = Buffer.from('%PDF-1.7\n1 0 obj\nendobj\n%%EOF\n');

test('a portrait opens only through a short link, after checking who asks', async ({ page, browser }) => {
  const id = person();
  await signIn(page, secondBoardUser);
  await page.goto(`${portal}/uyeler/${id}`);
  await upload(page, 'Fotoğraf ekle', 'foto.jpg', 'image/jpeg', await photo());
  const image = page.getByRole('img', { name: 'Belge Deneme' });
  await expect(image).toBeVisible();
  await expect.poll(() => image.evaluate((shown: HTMLImageElement) => [shown.naturalWidth, shown.naturalHeight])).toEqual([600, 800]);

  const name = fileName(id, 'portrait');
  const link = await linkTo(page, `/uyeler/${id}/foto`);
  expect(link).toContain(name);
  const answer = await fetch(link);
  expect(answer.headers.get('cache-control')).toBe('private, no-store');
  expect((await sharp(Buffer.from(await answer.arrayBuffer())).metadata()).exif).toBeUndefined();

  // Guessed, changed, or for something else than looking.
  expect(await plain(`${storage}/${name}`)).toBe(403);
  expect(await plain(link.replace(/Signature=./, 'Signature=x'))).toBe(403);
  expect(await plain(link.replace('Expires=60', 'Expires=9999'))).toBe(403);
  expect(await plain(link, 'DELETE')).toBe(403);
  expect(await plain(link.replace(name, 'portrait/other.webp'))).toBe(403);

  // Nobody without the level, and nothing through the API of the CMS.
  const visitor = await fresh(browser);
  expect(await linkTo(visitor, `/uyeler/${id}/foto`)).not.toContain('X-Amz');
  await signIn(visitor, seedEditor);
  expect((await ask(visitor, `/uyeler/${id}/foto`)).status()).toBe(404);
  expect((await ask(page, `/api/private-files`)).status()).toBe(403);

  // A new photo takes the place of the old one, also in storage.
  await upload(page, 'Fotoğrafı değiştir', 'foto.png', 'image/png', await sharp(await photo(500, 500)).png().toBuffer());
  await expect.poll(() => fileName(id, 'portrait')).not.toBe(name);
  await expect.poll(() => stored('portrait').includes(name.split('/')[1])).toBe(false);
  await upload(page, 'Fotoğrafı değiştir', 'foto.jpg', 'image/jpeg', Buffer.from('geen foto'));
  await expect(page.getByText('Bu fotoğraf açılamadı')).toBeVisible();
  await page.getByRole('button', { name: 'Sil', exact: true }).click();
  await expect(image).toHaveCount(0);
  expect(actions(id)).toBe('photo-saved photo-saved photo-deleted');
});

test('an old link stops after a minute', async ({ page }) => {
  const id = person();
  await signIn(page);
  await page.goto(`${portal}/uyeler/${id}`);
  await upload(page, 'Fotoğraf ekle', 'foto.jpg', 'image/jpeg', await photo(300, 300));
  await expect(page.getByRole('img', { name: 'Belge Deneme' })).toBeVisible();
  const { signedLink } = await import('../src/shared/files/sign');
  const made = (ago: number) => signedLink('GET', `${storage}/${fileName(id, 'portrait')}`, { id: 'private', secret: 'local-private' }, 60, { now: new Date(Date.now() - ago * 1000) });
  expect(await plain(made(30))).toBe(200);
  expect(await plain(made(61))).toBe(403);
});

test('only an administrator opens identity data, and every opening is logged', async ({ page, browser }) => {
  const id = person();
  await signIn(page);
  await page.goto(`${portal}/uyeler/${id}`);
  await page.getByText('Numara ekle veya düzelt').click();
  const save = async (number: string) => {
    await page.locator('[name=kind]').last().selectOption('T.C. kimlik no');
    await page.getByLabel('Numara', { exact: true }).fill(number);
    await page.getByRole('button', { name: 'Kaydet' }).click();
  };
  await save('10000000147');
  await expect(page.getByText('Bu numara doğru değil')).toBeVisible();
  await save('10000000146');
  await expect(page.getByText('T.C. kimlik no kaydedildi.')).toBeVisible();
  expect(database(`SELECT sealed FROM identity_records WHERE member_id = ${id}`)).not.toContain('10000000146');
  expect(await page.content()).not.toContain('10000000146');
  await page.getByRole('button', { name: 'Göster' }).click();
  await expect(page.getByText('10000000146')).toBeVisible();

  await upload(page, 'Fotoğraf veya PDF ekle', 'kimlik.pdf', 'application/pdf', pdf);
  await expect(page.getByText('Kontrol bekliyor')).toBeVisible();
  const link = await linkTo(page, `/uyeler/${id}/kimlik`);
  expect((await fetch(link)).headers.get('content-type')).toBe('application/pdf');
  expect(actions(id)).toBe('identity-saved:tc-number identity-opened:tc-number identity-saved:identity-copy identity-opened:identity-copy');

  // A board member sees that both exist, and opens neither.
  const member = await fresh(browser);
  await signIn(member, secondBoardUser);
  await member.goto(`${portal}/uyeler/${id}`);
  await expect(member.getByText('Kayıtlı', { exact: true })).toBeVisible();
  await expect(member.getByText('Kontrol bekliyor')).toBeVisible();
  await expect(member.getByRole('button', { name: 'Göster' })).toHaveCount(0);
  await expect(member.getByRole('link', { name: 'Fotokopiyi aç' })).toHaveCount(0);
  expect((await ask(member, `/uyeler/${id}/kimlik`)).status()).toBe(404);
  const listed = await (await ask(member, `/api/identity-records?where[member][equals]=${id}`)).text();
  expect(listed).toContain('tc-number');
  expect(listed).not.toContain('sealed');
  expect((await ask(member, `/api/identity-records?where[sealed][like]=1`)).status()).toBeGreaterThanOrEqual(400);

  // Checked means gone, and the log keeps who did it.
  const name = fileName(id, 'identity').split('/')[1];
  await page.getByRole('button', { name: 'Kontrol ettim, sil' }).click();
  await expect(page.getByText('Kontrol bekliyor')).toHaveCount(0);
  expect(stored('identity')).not.toContain(name);
  expect(await plain(link)).toBe(404);
  expect(actions(id)).toMatch(/identity-checked$/);
  await page.goto(`${portal}/sistem/kayitlar`);
  await expect(page.getByText('Kimliğini kontrol etti, fotokopi silindi').first()).toBeVisible();
});

test('a forgotten identity document and a half upload go by themselves, and a removed person leaves nothing', async ({ page }) => {
  const id = person();
  await signIn(page);
  await page.goto(`${portal}/uyeler/${id}`);
  await upload(page, 'Fotoğraf veya PDF ekle', 'kimlik.jpg', 'image/jpeg', await photo());
  await expect(page.getByText('Kontrol bekliyor')).toBeVisible();
  await upload(page, 'Fotoğraf ekle', 'foto.jpg', 'image/jpeg', await photo(300, 300));
  await expect(page.getByRole('img', { name: 'Belge Deneme' })).toBeVisible();
  database(`INSERT INTO private_files (kind, member_id, name, ready, created_at) VALUES ('identity', ${id}, 'identity/half-${id}.webp', false, now() - interval '2 hours')`);
  database(`INSERT INTO identity_records (member_id, kind, sealed) VALUES (${id}, 'tc-number', 'x')`);
  const hourly = async () => expect((await page.request.get(`${portal}/api/hourly`, { headers: { authorization: 'Bearer only-for-tests' } })).status()).toBe(204);
  const files = () => database(`SELECT string_agg(kind::text, ' ' ORDER BY id) FROM private_files WHERE member_id = ${id}`);

  database(`UPDATE private_files SET created_at = now() - interval '29 days' WHERE member_id = ${id} AND ready`);
  await hourly();
  expect(files()).toBe('identity portrait');
  const name = fileName(id, 'identity').split('/')[1];
  database(`UPDATE private_files SET created_at = now() - interval '31 days' WHERE member_id = ${id}`);
  await hourly();
  expect(files()).toBe('portrait');
  expect(stored('identity')).not.toContain(name);
  expect(actions(id)).toMatch(/identity-deleted:identity-copy$/);

  const portrait = fileName(id, 'portrait').split('/')[1];
  expect((await page.request.delete(`${portal}/api/members/${id}`, { headers: { origin: portal } })).status()).toBe(200);
  expect(files()).toBe('');
  expect(database(`SELECT count(*) FROM log_entries WHERE action = 'deleted' AND collection = 'members' AND record = '${id}'`)).toBe('1');
  expect(stored('portrait')).not.toContain(portrait);
  expect(database(`SELECT count(*) FROM identity_records WHERE sealed = 'x'`)).toBe('0');
});
