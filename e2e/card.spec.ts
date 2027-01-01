import { expect, type Locator, type Page, test } from '@playwright/test';
import jsQR from 'jsqr';
import sharp from 'sharp';
import { enter, newMember, site, visitor } from './member';
import { database, pick, portal, signIn } from './portal';

const card = `${site}/tr/uyem/kart`;
const codeOf = (id: string) => database(`SELECT card_code FROM members WHERE id = ${id}`);
const phone = { viewport: { width: 390, height: 844 }, hasTouch: true };

/** What a camera reads from the screen, or from one thing on it. */
async function scan(seen: Page | Locator) {
  const { data, info } = await sharp(await seen.screenshot()).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return jsQR(new Uint8ClampedArray(data), info.width, info.height)?.data;
}
const qr = (page: Page) => page.getByRole('img', { name: 'QR kodum' });
const status = (page: Page) => page.locator('section [role=status]');

test('the card is one tap away, and its code never changes by itself', async ({ browser }) => {
  const { id, email } = newMember();
  const page = await visitor(browser, phone);
  await enter(page, email);
  await page.getByRole('navigation', { name: 'Üye sayfaları' }).getByRole('link', { name: 'QR kodum' }).click();
  await expect(page).toHaveURL(card);
  await expect(status(page)).toContainText('Aktif');
  await expect(page.getByText('Giriş Denemesi')).toBeVisible();
  await expect(page.getByText(`BFBD${database(`SELECT member_number FROM members WHERE id = ${id}`)}`)).toBeVisible();

  // Read from one screen of a phone, without scrolling.
  const code = codeOf(id);
  expect(Buffer.from(code, 'base64url')).toHaveLength(16);
  expect(await scan(page)).toBe(`${site}/k/${code}`);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);

  // Lapsed: the same code, no longer green. The open page finds out by itself when it comes back into view.
  database(`UPDATE members SET valid_until = now() - interval '2 days' WHERE id = ${id}`);
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await expect(status(page)).toContainText('Sona erdi');
  await page.reload();
  await expect(status(page)).toContainText('Sona erdi');
  await expect(page.getByText('Ödeyince aynı QR kodu yeniden geçerli olur.')).toBeVisible();
  expect(await scan(page)).toBe(`${site}/k/${code}`);
  database(`UPDATE members SET valid_until = now() + interval '300 days' WHERE id = ${id}`);
  await page.reload();
  await expect(status(page)).toContainText('Aktif');
  expect(codeOf(id)).toBe(code);

  const times: number[] = [];
  for (let i = 0; i < 5; i++) {
    const start = Date.now();
    await page.goto(card, { waitUntil: 'commit' });
    await expect(status(page)).toContainText('Aktif');
    times.push(Date.now() - start);
  }
  expect(times.sort((a, b) => a - b)[2], 'to open the card, in ms').toBeLessThan(1000);
  await page.context().close();
});

test('an ordinary phone learns nothing from the code', async ({ browser, request }) => {
  const { id, email } = newMember();
  const page = await visitor(browser);
  await enter(page, email);
  await page.goto(card);
  await expect(status(page)).toBeVisible();

  const stranger = await visitor(browser, { locale: 'nl-BE' });
  await stranger.goto(`${site}/k/${codeOf(id)}`);
  await expect(stranger).toHaveURL(`${site}/nl/k/${codeOf(id)}`);
  await expect(stranger.getByRole('heading', { level: 1 })).toHaveText('Dit is de code van een ledenkaart');
  await expect(stranger.locator('meta[name=robots]')).toHaveAttribute('content', /noindex/);
  const real = await stranger.locator('body').innerText();
  expect(await stranger.content()).not.toContain('Denemesi');
  await stranger.goto(`${site}/nl/k/AAAAAAAAAAAAAAAAAAAAAA`);
  expect(await stranger.locator('body').innerText()).toBe(real); // a made-up code gives the same answer

  // Nothing of the card without signing in.
  for (const path of ['kart/durum', 'kart/baglantisiz']) expect((await request.get(`${site}/tr/uyem/${path}`)).status()).toBe(401);
  for (const path of ['', '/kart', '/uyelik', '/bilgi']) {
    await stranger.goto(`${site}/tr/uyem${path}`);
    await expect(stranger).toHaveURL(`${site}/tr/giris`);
  }
  await stranger.context().close();
  await page.context().close();
});

test('the board gives a new code, and nobody can read one', async ({ page, browser }) => {
  const { id, email } = newMember();
  const member = await visitor(browser);
  await enter(member, email);
  await member.goto(card);
  const old = await scan(qr(member));

  await signIn(page);
  await page.goto(`${portal}/uyeler/${id}`);
  await page.getByLabel('Fotoğraf ekle').setInputFiles({ name: 'foto.jpg', mimeType: 'image/jpeg', buffer: await sharp({ create: { width: 900, height: 1200, channels: 3, background: '#17603A' } }).jpeg().toBuffer() });
  await expect(page.getByRole('img', { name: 'Giriş Denemesi' })).toBeVisible();
  await member.reload();
  const photo = member.getByRole('img', { name: 'Giriş Denemesi' });
  await expect.poll(() => photo.evaluate((shown: HTMLImageElement) => shown.naturalWidth)).toBe(600);
  expect(await (await member.request.get(`${card}/baglantisiz`)).text()).toContain('src="data:image/webp;base64,');

  await page.getByText('Yeni QR kodu ver', { exact: true }).click();
  await page.getByRole('button', { name: 'Yeni kod ver' }).click();
  await expect(page.getByText('Yeni QR kodu hazır.')).toBeVisible();
  expect(database(`SELECT count(*) FROM members WHERE card_code = '${old!.split('/').at(-1)}'`)).toBe('0');
  await member.reload();
  const fresh = await scan(qr(member));
  expect(fresh).toBe(`${site}/k/${codeOf(id)}`);
  expect(fresh).not.toBe(old);
  expect(database(`SELECT action || coalesce(details, '') FROM log_entries WHERE collection = 'members' AND record = '${id}' ORDER BY id DESC LIMIT 1`)).toBe('card-renewed');

  const ask = (path: string) => page.request.get(portal + path, { headers: { 'sec-fetch-site': 'same-origin' } });
  const record = await ask(`/api/members/${id}?showHiddenFields=true`);
  expect(record.status()).toBe(200);
  expect(await record.text()).not.toContain(codeOf(id));
  expect((await ask(`/api/members?where[cardCode][equals]=${codeOf(id)}`)).status()).not.toBe(200);
  await page.request.patch(`${portal}/api/members/${id}`, { headers: { origin: portal }, data: { cardCode: 'chosen-by-someone' } });
  expect(codeOf(id)).not.toBe('chosen-by-someone');
  await member.context().close();
});

test('without a connection the card stays, but not its status', async ({ browser }) => {
  const { id, email } = newMember();
  const context = await browser.newContext(phone);
  const page = await context.newPage();
  await enter(page, email);
  await page.goto(card);
  await expect(status(page)).toContainText('Aktif');
  await expect.poll(() => page.evaluate(async () => !!(await caches.match('/card')))).toBe(true);
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => {}));

  await context.setOffline(true);
  await expect(status(page)).toContainText('durum kontrol edilemiyor');
  await expect(page.getByText('Aktif')).toHaveCount(0);
  // Opened from the home screen while offline.
  await page.goto(card);
  await expect(page.getByText('Bağlantı yok, durum kontrol edilemiyor')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Giriş Denemesi' })).toBeVisible();
  await expect(page.getByText('Aktif')).toHaveCount(0);
  expect(await scan(page)).toBe(`${site}/k/${codeOf(id)}`);
  await context.setOffline(false); // opens the real card by itself
  await expect(status(page)).toContainText('Aktif');

  const manifest = await (await page.request.get(new URL((await page.locator('link[rel=manifest]').getAttribute('href'))!, site).href)).json();
  expect(manifest).toMatchObject({ start_url: '/tr/uyem/kart', display: 'standalone' });
  for (const { src } of manifest.icons) expect((await page.request.get(site + src)).headers()['content-type']).toBe('image/png');

  // Signing out leaves nothing on the phone.
  await page.getByRole('button', { name: 'Çıkış yap' }).click();
  await expect(page).toHaveURL(`${site}/tr/giris`);
  await expect.poll(() => page.evaluate(async () => !!(await caches.match('/card')))).toBe(false);
  await context.close();
});

test('members see and change their own data, and never that of someone else', async ({ browser }) => {
  const [{ id, email }, other] = [newMember("phone = '+32470000001'"), newMember("first_name = 'Yabancı', phone = '+32470000002'")];
  for (const [member, amount] of [[id, 80], [other.id, 61]] as const) {
    const period = database(`INSERT INTO membership_periods (member_id, starts_on, ends_on) VALUES (${member}, '2026-03-05', '2027-03-04') RETURNING id`).split('\n')[0];
    database(`INSERT INTO payments (member_id, amount, expected, fee_type, support, paid_on, method, period_id, confirmed_on) VALUES (${member}, ${amount}, 60, 'standard', ${amount - 60}, '2026-03-05', 'cash', ${period}, '2026-03-05')`);
  }
  const page = await visitor(browser, phone);
  await enter(page, email);
  await page.goto(`${site}/tr/uyem/uyelik?id=${other.id}&member=${other.id}`);
  await expect(page.getByText('05.03.2026 – 04.03.2027')).toHaveCount(1);
  await expect(page.getByText('80 €', { exact: true })).toBeVisible();
  await expect(page.getByText('20 € derneğe destek')).toBeVisible();
  await expect(page.getByText('61 €')).toHaveCount(0);
  for (const path of [`/${other.id}`, `/kart/${other.id}`, `/bilgi/${other.id}`]) expect((await page.request.get(`${site}/tr/uyem${path}`)).status()).toBe(404);
  const mine = await (await page.request.get(`${card}/baglantisiz?id=${other.id}`)).text();
  expect(mine).toContain('Giriş');
  expect(mine).not.toContain('Yabancı');

  await page.goto(`${site}/tr/uyem/bilgi`);
  await expect(page.getByLabel('Ad ve soyad')).toHaveCount(0); // shown, but not as a field
  await page.getByLabel('Telefon').fill('123');
  await page.getByRole('button', { name: 'Kaydet' }).click();
  await expect(page.getByLabel('Telefon')).toBeFocused();
  await page.getByLabel('Telefon').fill('06 12 34 56 78');
  await pick(page, 'country', 'NL');
  await page.getByLabel('Sokak ve numara').fill('Teststraat 5');
  await page.getByLabel('Posta kodu').fill('3011ab');
  await page.getByLabel('Şehir').fill('rotterdam');
  await pick(page, 'language', 'nl');
  // Whoever adds fields to what the browser sends changes nothing with them.
  await page.route('**/uyem/bilgi', async (route) => {
    if (route.request().method() !== 'POST') return route.continue();
    const body = route.request().postDataBuffer()!.toString('utf8');
    const line = /^(--[^\r\n]+)\r\n/.exec(body)![1];
    const extra = Object.entries({ '1_id': other.id, '1_member': other.id, '1_feeType': 'child', '1_firstName': 'Sahte' }).map(([name, value]) => `${line}\r\nContent-Disposition: form-data; name="${name}"\r\n\r\n${value}\r\n`).join('');
    await route.continue({ postData: extra + body });
  });
  await page.getByRole('button', { name: 'Kaydet' }).click();
  await expect(page.getByText('Bilgilerin kaydedildi.')).toBeVisible();
  const row = (member: string) => database(`SELECT concat_ws('|', first_name, fee_type, phone, address, postal_code, city, province, language) FROM members WHERE id = ${member}`);
  expect(row(id)).toBe('Giriş|standard|+31612345678|Teststraat 5|3011 AB|ROTTERDAM|nl');
  expect(row(other.id)).toBe('Yabancı|standard|+32470000002');
  expect(database(`SELECT action || ' ' || details || ' ' || (by_id IS NULL) FROM log_entries WHERE collection = 'members' AND record = '${id}'`)).toBe('changed-own phone,country,address,postalCode,city,language true');
  await page.context().close();
});
