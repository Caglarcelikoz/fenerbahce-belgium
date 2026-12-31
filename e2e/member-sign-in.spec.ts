import { randomUUID } from 'node:crypto';
import { type Browser, expect, type Page, test } from '@playwright/test';
import { database, lastMail, mailCount, portal, signIn } from './portal';

const site = 'http://localhost:3101';
const COOKIE = 'uye';

/** A member with an open account, and an address nobody else uses. */
function newMember(more = '') {
  const email = `uye-${randomUUID().slice(0, 8)}@example.com`;
  const id = database(`INSERT INTO members (first_name, last_name, fee_type, account_status, email, member_number, valid_until)
    VALUES ('Giriş', 'Denemesi', 'standard', 'active', '${email}', (SELECT max(member_number) + 1 FROM members), now() + interval '200 days') RETURNING id`).split('\n')[0];
  if (more) database(`UPDATE members SET ${more} WHERE id = ${id}`);
  return { id, email };
}
const visitor = async (browser: Browser, options = {}) => (await browser.newContext(options)).newPage();
async function ask(page: Page, email: string, language = 'tr') {
  const before = mailCount();
  await page.goto(`${site}/${language}/giris`);
  await page.locator('[name=email]').fill(email);
  await page.locator('[name=email]').press('Enter');
  await expect(page).toHaveURL(`${site}/${language}/giris/kod`);
  return before;
}
async function enter(page: Page, email: string) {
  const before = await ask(page, email);
  await page.getByLabel('6 haneli kod').fill((await lastMail(email, before)).code);
  await expect(page).toHaveURL(`${site}/tr/uyem`);
}
const cookieOf = async (page: Page) => (await page.context().cookies(site)).find(({ name }) => name === COOKIE);

test('a code from the mail signs in, once, and for half a year', async ({ page, browser }) => {
  const { email, id } = newMember();
  const before = await ask(page, email.toUpperCase(), 'nl');
  const mail = await lastMail(email, before);
  expect(mail.subject).toBe(`Je code om in te loggen: ${mail.code}`);
  const field = page.getByLabel('Code van 6 cijfers');
  await expect(field).toHaveAttribute('inputmode', 'numeric');
  await expect(field).toHaveAttribute('autocomplete', 'one-time-code');

  await field.fill(mail.code === '000000' ? '000001' : '000000');
  await expect(page.getByText('De code klopt niet.')).toBeVisible();
  const start = Date.now();
  await field.fill(`${mail.code.slice(0, 3)} ${mail.code.slice(3)}`); // pasted with a space: sends itself
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Dag Giriş');
  expect(Date.now() - start, 'from the code to the page, in ms').toBeLessThan(1500);
  expect(database(`SELECT last_sign_in_at > now() - interval '1 minute' FROM members WHERE id = ${id}`)).toBe('t');

  const cookie = (await cookieOf(page))!;
  expect(cookie).toMatchObject({ httpOnly: true, sameSite: 'Lax' });
  expect(cookie.expires).toBeGreaterThan(Date.now() / 1000 + 179 * 86_400);
  expect(database('SELECT string_agg(token, $$ $$) FROM member_sessions')).not.toContain(cookie.value);

  // The link of the same mail is used up with the code, or not: it is a second way in, so it must be dead now.
  const other = await visitor(browser);
  await other.goto(mail.link);
  await expect(other.getByText('Deze code of link werkt niet meer.')).toBeVisible();
  await other.context().close();

  // A member is nobody on the portal.
  expect((await page.request.get(`${portal}/api/members`, { headers: { cookie: `${COOKIE}=${cookie.value}` } })).status()).toBe(403);
});

test('the link works on another device, after one press', async ({ page, browser }) => {
  const { email } = newMember();
  const before = await ask(page, email);
  const { link } = await lastMail(email, before);
  for (let i = 0; i < 3; i++) expect((await page.request.get(link)).status()).toBe(200); // a mail scanner

  const phone = await visitor(browser, { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Mobile/15E148 Safari/604.1' });
  await phone.goto(link);
  await expect(phone.locator('meta[name=referrer]')).toHaveAttribute('content', 'no-referrer');
  await phone.getByRole('button', { name: 'Giriş yap' }).click();
  await expect(phone).toHaveURL(`${site}/tr/uyem`);
  await phone.goto(`${site}/tr/giris`);
  await expect(phone).toHaveURL(`${site}/tr/uyem`); // already signed in
  await phone.goto(`${site}/tr/uyem/bilgi`);
  await expect(phone.getByText('iPhone · Safari')).toBeVisible();

  await enter(page, email);
  await page.goto(`${site}/tr/uyem/bilgi`);
  await page.getByRole('button', { name: 'Çıkış yap: iPhone · Safari' }).click();
  await expect(page.getByText('iPhone · Safari')).toHaveCount(0);
  await phone.reload();
  await expect(phone).toHaveURL(`${site}/tr/giris`);
  await expect(page.getByText('Bu cihaz')).toBeVisible();

  await enter(phone, email);
  await page.getByRole('button', { name: 'Bütün cihazlardan çıkış yap' }).click();
  await expect(page).toHaveURL(`${site}/tr/giris`);
  expect(await cookieOf(page)).toBeUndefined();
  await phone.goto(`${site}/tr/uyem`);
  await expect(phone).toHaveURL(`${site}/tr/giris`);
  await phone.context().close();
});

test('nobody learns who is a member, and guessing stops', async ({ page }) => {
  const { email } = newMember();
  const screens: string[] = [];
  for (const address of [email, 'kimse@example.com']) {
    const before = await ask(page, address);
    screens.push(await page.locator('main').innerText());
    if (address !== email) expect(mailCount()).toBe(before);
    for (let i = 0; i < 5; i++) {
      await page.getByLabel('6 haneli kod').fill('');
      const answer = page.waitForResponse((response) => response.request().method() === 'POST');
      await page.getByLabel('6 haneli kod').fill('99999' + i);
      await answer;
      await expect(page.getByText('Kod hatalı.')).toBeVisible();
    }
    await page.getByLabel('6 haneli kod').fill('');
    await page.getByLabel('6 haneli kod').fill('123456');
    await expect(page.getByText('Bu kod veya bağlantı artık geçerli değil.')).toBeVisible();
  }
  expect(screens[0]).toBe(screens[1]);

  // Ten open codes a day for one address, known or not.
  database("INSERT INTO member_codes (address, source, browser, code, link, expires_at) SELECT address, 'x', address || n, 'x', address || n, now() FROM (SELECT address FROM member_codes ORDER BY id DESC LIMIT 2) a, generate_series(1, 9) n");
  for (const address of [email, 'kimse@example.com']) {
    await page.goto(`${site}/tr/giris`);
    await page.getByLabel('E-posta').fill(address);
    await page.getByRole('button', { name: 'Kod gönder' }).click();
    await expect(page.getByText('Çok fazla kod istendi.')).toBeVisible();
    await expect(page.getByLabel('E-posta')).toHaveValue(address);
  }
  await page.goto(`${site}/tr/giris/kod`);
  database("UPDATE member_codes SET expires_at = now()");
  await page.getByLabel('6 haneli kod').fill('123456');
  await expect(page.getByText('Bu kod veya bağlantı artık geçerli değil.')).toBeVisible();
});

test('a new address must be confirmed, and the old one hears about it', async ({ page, browser }) => {
  const [{ email, id }, taken] = [newMember(), newMember()];
  await enter(page, email);
  const change = async (address: string) => {
    const before = mailCount();
    await page.goto(`${site}/tr/uyem/bilgi`);
    await page.getByLabel('Yeni e-posta adresi').fill(address);
    await page.getByRole('button', { name: 'Adresi değiştir' }).click();
    await expect(page.getByText('Yeni adresine bir bağlantı gönderdik.')).toBeVisible();
    return lastMail(address, before);
  };
  const reader = await visitor(browser);
  await reader.goto((await change(taken.email)).link);
  await reader.getByRole('button', { name: 'Onayla' }).click();
  await expect(reader.getByText('Bu adres başka bir üye hesabında kullanılıyor.')).toBeVisible();

  const { link } = await change(`yeni-${email}`);
  expect(database(`SELECT email FROM members WHERE id = ${id}`)).toBe(email);
  await reader.goto(link.replace('/eposta/', '/giris/')); // a link to confirm never signs in
  await expect(reader.getByRole('button', { name: 'Giriş yap' })).toHaveCount(0);
  const before = mailCount();
  await reader.goto(link);
  await reader.getByRole('button', { name: 'Onayla' }).click();
  await expect(reader.getByText('Yeni adresin kaydedildi.')).toBeVisible();
  expect(database(`SELECT email FROM members WHERE id = ${id}`)).toBe(`yeni-${email}`);
  expect((await lastMail(email, before)).subject).toBe('E-posta adresin değiştirildi');
  await reader.goto(link);
  await expect(reader.getByRole('button', { name: 'Onayla' })).toBeVisible();
  await reader.getByRole('button', { name: 'Onayla' }).click();
  await expect(reader.getByText('artık geçerli değil')).toBeVisible();
  await page.reload();
  await expect(page.getByText(`yeni-${email}`)).toBeVisible(); // still signed in
  await reader.context().close();
});

test('the board changes an address or removes someone, and every session ends', async ({ page, browser }) => {
  const [{ email, id }, other] = [newMember(), newMember()];
  const member = await visitor(browser);
  await enter(member, email);
  await signIn(page);
  const save = (data: object) => page.request.patch(`${portal}/api/members/${id}`, { headers: { origin: portal }, data });

  expect((await save({ email: other.email.toUpperCase() })).status()).toBe(400);
  expect((await save({ phone: '0470 00 00 09' })).status()).toBe(200);
  await member.reload();
  await expect(member).toHaveURL(`${site}/tr/uyem`);

  expect((await save({ email: `kurul-${email}` })).status()).toBe(200);
  expect(database(`SELECT details FROM log_entries WHERE collection = 'members' AND record = '${id}' ORDER BY id DESC LIMIT 1`)).toBe('email');
  await member.reload();
  await expect(member).toHaveURL(`${site}/tr/giris`);

  await enter(member, `kurul-${email}`);
  await page.goto(`${portal}/uyeler/${id}`);
  await page.getByText('Üyelikten çıkar', { exact: true }).first().click();
  await page.getByLabel('Neden').fill('Deneme');
  await page.getByRole('button', { name: 'Üyelikten çıkar' }).click();
  await expect(page.getByText('tarihinde üyelikten çıkarıldı.')).toBeVisible();
  await member.reload();
  await expect(member).toHaveURL(`${site}/tr/giris`);
  const before = await ask(member, `kurul-${email}`);
  await member.waitForTimeout(300);
  expect(mailCount()).toBe(before); // whoever was removed gets no code
  await member.context().close();
});

test('who lapsed signs in and sees how to pay, and a visit keeps the session alive', async ({ page }) => {
  const { email, id } = newMember("valid_until = now() - interval '3 days'");
  await enter(page, email);
  await expect(page.getByText('Ödemen onaylanana kadar üyelik hakların yok')).toBeVisible();
  await page.getByRole('link', { name: 'Ödeme bilgilerini aç' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Aidat ödemesi');

  database(`UPDATE member_sessions SET last_seen_at = now() - interval '100 days', expires_at = now() + interval '80 days' WHERE member_id = ${id}`);
  await page.goto(`${site}/tr/uyem`);
  expect(database(`SELECT expires_at > now() + interval '179 days' FROM member_sessions WHERE member_id = ${id}`)).toBe('t');
  database(`UPDATE member_sessions SET expires_at = now() WHERE member_id = ${id}`);
  await page.goto(`${site}/tr/uyem`);
  await expect(page).toHaveURL(`${site}/tr/giris`);
});
