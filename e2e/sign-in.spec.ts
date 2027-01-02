import { execFileSync } from 'node:child_process';
import { expect, test, type Page } from '@playwright/test';
import { secondBoardUser, seedBoardUser } from '../src/seed/data';
import { database, giveCode, givePassword, invite, lastMail, mailCount, portal, sessionCookie, signIn } from './portal';

const json = { 'content-type': 'application/json', origin: portal };
const api = (page: Page, path: string, data?: object, method = 'POST') => page.request.fetch(`${portal}/api${path}`, { method, headers: json, data });
const isSignedIn = async (page: Page) => (await (await api(page, '/board-users/me', undefined, 'GET')).json()).user !== null;

/** Someone invited by the seed user, with a password of their own. */
async function newUser(page: Page, name: string) {
  const user = { name, email: `${name}-${Date.now()}@example.com`, password: 'uzun-bir-parola-1907' };
  return { ...user, link: await invite(page, { ...user, role: 'board-member' }) };
}

async function choosePassword(page: Page, link: string, password: string) {
  await page.goto(link);
  await page.getByLabel('Yeni parola', { exact: true }).fill(password);
  await page.getByLabel('Yeni parola, tekrar').fill(password);
  await page.getByRole('button', { name: 'Parolayı kaydet' }).click();
}

const card = (page: Page, text: string) => page.getByRole('listitem').filter({ hasText: text });

test('the right password alone gives no session, in any way', async ({ page }) => {
  const sessions = () => database('SELECT count(*) FROM board_users_sessions');
  const before = sessions();
  await givePassword(page);
  expect(await sessionCookie(page)).toBeUndefined();
  await page.goto(`${portal}/sistem/kullanicilar`);
  await expect(page).toHaveURL(`${portal}/giris`);

  const { email, password } = seedBoardUser;
  const token = 'x'.repeat(40);
  for (const path of ['/login', '/login/', '/LOGIN', '//login', '/login?depth=0', '/first-register', '/forgot-password', '/reset-password', '/unlock']) {
    const answer = await api(page, `/board-users${path}`, { email, password, token, name: 'x' });
    expect(answer.status(), path).toBe(404);
    expect(answer.headers()['set-cookie'], path).toBeUndefined();
  }
  const form = await page.request.post(`${portal}/api/board-users/login`, { headers: { origin: portal }, multipart: { _payload: JSON.stringify({ email, password }) } });
  expect(form.status()).toBe(404);
  expect((await api(page, '/board-users/refresh-token')).status()).toBe(403);
  expect(await isSignedIn(page)).toBe(false);
  expect(sessions()).toBe(before);
});

test('the code works once, only in the same browser, and is not stored readable', async ({ page, browser }) => {
  const code = await givePassword(page);
  expect(database('SELECT code FROM sign_in_codes ORDER BY id DESC LIMIT 1')).toMatch(/^[0-9a-f]{64}$/);

  const other = await (await browser.newContext()).newPage();
  await other.goto(`${portal}/giris/kod`);
  await giveCode(other, code);
  await expect(other.getByText('Bu kod artık geçerli değil')).toBeVisible();

  const cookies = await page.context().cookies(`${portal}/giris`);
  await giveCode(page, code);
  await expect(page).toHaveURL(`${portal}/`);

  await other.context().addCookies(cookies.filter(({ name }) => name === 'giris'));
  await giveCode(other, code);
  await expect(other.getByText('Bu kod artık geçerli değil')).toBeVisible();
});

test('a code ends after ten minutes and after five wrong attempts', async ({ page }) => {
  const late = await givePassword(page);
  const minutes = Number(database("SELECT extract(epoch FROM expires_at - now()) / 60 FROM sign_in_codes ORDER BY id DESC LIMIT 1"));
  expect(minutes).toBeGreaterThan(9);
  expect(minutes).toBeLessThanOrEqual(10);
  database('UPDATE sign_in_codes SET expires_at = now() WHERE used_at IS NULL');
  await giveCode(page, late);
  await expect(page.getByText('Bu kod artık geçerli değil')).toBeVisible();

  const code = await givePassword(page);
  for (let i = 0; i < 5; i++) {
    await giveCode(page, code === '000000' ? '111111' : '000000');
    await expect(page.getByText('Kod hatalı')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Giriş yap' })).toBeEnabled();
  }
  await giveCode(page, code);
  await expect(page.getByText('Bu kod artık geçerli değil')).toBeVisible();
  expect(await sessionCookie(page)).toBeUndefined();
});

test('a session lasts 12 hours, is not extended, and ends on signing out', async ({ page }) => {
  const token = await signIn(page);
  const { expires, httpOnly, sameSite } = (await sessionCookie(page))!;
  expect(expires - Date.now() / 1000).toBeGreaterThan(12 * 3600 - 60);
  expect(expires - Date.now() / 1000).toBeLessThanOrEqual(12 * 3600);
  expect({ httpOnly, sameSite }).toEqual({ httpOnly: true, sameSite: 'Lax' });

  const refreshed = await api(page, '/board-users/refresh-token');
  expect(refreshed.status()).toBe(200);
  expect(refreshed.headers()['set-cookie']).toBeUndefined();
  expect((await refreshed.json()).exp).toBe(JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString()).exp);

  await page.goto(portal);
  await page.getByRole('button', { name: 'Çıkış yap' }).click();
  await expect(page).toHaveURL(`${portal}/giris`);
  // A copy of the cookie is worth nothing any more, and never works in a header.
  const copies: Record<string, string>[] = [{ cookie: `payload-token=${token}`, origin: portal }, { authorization: `JWT ${token}` }, { authorization: `Bearer ${token}` }];
  for (const headers of copies) {
    expect((await page.request.get(`${portal}/api/members`, { headers })).status()).toBe(403);
  }
});

test('a remembered browser needs only the password, for 14 days, for one person, until the password changes', async ({ page, browser }) => {
  await signIn(page);
  const user = await newUser(page, 'hatirla');
  const theirs = await (await browser.newContext()).newPage();
  await choosePassword(theirs, user.link, user.password);
  await expect(theirs.getByText('Parolan kaydedildi.')).toBeVisible();
  const passwordOnly = async (who: { email: string; password: string }) => {
    await theirs.goto(`${portal}/giris`);
    await theirs.getByLabel('E-posta').fill(who.email);
    await theirs.getByLabel('Parola').fill(who.password);
    await theirs.getByRole('button', { name: 'Devam et' }).click();
  };
  const signOut = async () => {
    await theirs.getByRole('button', { name: 'Çıkış yap' }).click();
    await expect(theirs).toHaveURL(`${portal}/giris`);
  };

  const code = await givePassword(theirs, user);
  await theirs.getByLabel('Bu cihazı 14 gün hatırla').check();
  await giveCode(theirs, code);
  await expect(theirs).toHaveURL(`${portal}/`);
  const kept = (await theirs.context().cookies(`${portal}/giris`)).find(({ name }) => name === 'cihaz')!;
  expect(kept).toMatchObject({ httpOnly: true, sameSite: 'Strict' });
  expect(kept.expires - Date.now() / 1000).toBeCloseTo(14 * 24 * 60 * 60, -2);
  const row = `FROM remembered_browsers r JOIN board_users u ON u.id = r.user_id WHERE u.email = '${user.email}'`;
  expect(database(`SELECT browser ${row}`)).toMatch(/^[0-9a-f]{64}$/);
  await signOut();

  const before = mailCount();
  await passwordOnly({ ...user, password: 'wrong' });
  await expect(theirs.getByText('E-posta veya parola hatalı')).toBeVisible();
  await passwordOnly(user);
  await expect(theirs).toHaveURL(`${portal}/`);
  expect(await isSignedIn(theirs)).toBe(true);
  expect(mailCount()).toBe(before);
  await signOut();

  await passwordOnly(seedBoardUser); // someone else in the same browser
  await expect(theirs).toHaveURL(`${portal}/giris/kod`);

  database(`UPDATE remembered_browsers SET expires_at = now() WHERE id IN (SELECT r.id ${row})`);
  await passwordOnly(user);
  await expect(theirs).toHaveURL(`${portal}/giris/kod`);

  database(`UPDATE remembered_browsers SET expires_at = now() + interval '1 day' WHERE id IN (SELECT r.id ${row})`);
  await page.reload();
  await card(page, user.email).getByText('Değiştir', { exact: true }).click();
  await card(page, user.email).getByRole('button', { name: 'Parolayı sıfırla' }).click();
  await expect(page.getByText('yeni bir bağlantı gönderildi')).toBeVisible();
  expect(database(`SELECT count(*) ${row}`)).toBe('0');
});

test('two sign-ins at the same moment both work', async ({ browser }) => {
  const pages = await Promise.all([1, 2, 3].map(async () => (await browser.newContext()).newPage()));
  const codes: string[] = [];
  for (const page of pages) codes.push(await givePassword(page));
  await Promise.all(pages.map((page, i) => giveCode(page, codes[i])));
  for (const page of pages) {
    await expect(page).toHaveURL(`${portal}/`);
    expect(await isSignedIn(page)).toBe(true);
  }
});

test('nothing outside our own screens changes users, codes or the log', async ({ page }) => {
  await signIn(page);
  const id = database(`SELECT id FROM board_users WHERE email = '${seedBoardUser.email}'`);
  expect((await api(page, `/board-users/${id}`, { email: 'x@example.com', password: 'x' }, 'PATCH')).status()).toBe(403);
  expect((await api(page, '/board-users', { name: 'x', email: 'x@example.com', password: 'x' })).status()).toBe(403);
  expect((await api(page, `/board-users/${id}`, undefined, 'DELETE')).status()).toBe(403);
  expect((await api(page, '/log-entries', { action: 'invited' })).status()).toBe(403);
  for (const path of ['/sign-in-codes', '/remembered-browsers']) expect((await api(page, path, undefined, 'GET')).status(), path).toBe(403);
  const users = await (await api(page, '/board-users', undefined, 'GET')).text();
  for (const secret of ['hash', 'salt', 'resetPasswordToken']) expect(users).not.toContain(secret);
});

test('an invited person chooses a password once and signs in with it', async ({ page, browser }) => {
  await signIn(page);
  const user = await newUser(page, 'davetli');
  await expect(card(page, user.email)).toContainText('Davet bekliyor');

  const theirs = await (await browser.newContext()).newPage();
  await theirs.goto(user.link);
  await choosePassword(theirs, user.link, user.password);
  await expect(theirs.getByText('Parolan kaydedildi.')).toBeVisible();
  expect(await sessionCookie(theirs)).toBeUndefined();
  expect(await isSignedIn(theirs)).toBe(false);

  await choosePassword(theirs, user.link, 'nog-een-keer-1907');
  await expect(theirs.getByText('Bu bağlantı artık geçerli değil')).toBeVisible();

  await signIn(theirs, user);

  await page.reload();
  await expect(card(page, user.email)).toContainText('Etkin');
});

test('a forgotten password is renewed by email and ends every session', async ({ page, browser }) => {
  await signIn(page);
  const user = await newUser(page, 'unutkan');
  const theirs = await (await browser.newContext()).newPage();
  await choosePassword(theirs, user.link, user.password);
  await expect(theirs.getByText('Parolan kaydedildi.')).toBeVisible();
  await signIn(theirs, user);

  const visitor = await (await browser.newContext()).newPage();
  const ask = async (email: string) => {
    await visitor.goto(`${portal}/parola`);
    await visitor.getByLabel('E-posta').fill(email);
    await visitor.getByRole('button', { name: 'Bağlantı gönder' }).click();
    await expect(visitor.getByText('Bu adres kayıtlıysa bir bağlantı gönderdik')).toBeVisible();
  };
  const before = mailCount();
  await ask('niemand@example.com');
  await ask(user.email);
  const { link } = await lastMail(user.email, before);
  expect(mailCount()).toBe(before + 1);

  await choosePassword(visitor, link, 'yepyeni-parola-1907');
  await expect(visitor.getByText('Parolan kaydedildi.')).toBeVisible();
  expect(await isSignedIn(visitor)).toBe(false);
  expect(await isSignedIn(theirs)).toBe(false);
  await signIn(visitor, { ...user, password: 'yepyeni-parola-1907' });
});

test('an administrator resets a password and changes an address: logged, and it ends the sessions', async ({ page, browser }) => {
  await signIn(page);
  const user = await newUser(page, 'uye');
  const theirs = await (await browser.newContext()).newPage();
  await choosePassword(theirs, user.link, user.password);
  await expect(theirs.getByText('Parolan kaydedildi.')).toBeVisible();
  await signIn(theirs, user);

  await page.reload();
  await card(page, user.email).getByText('Değiştir', { exact: true }).click();
  await card(page, user.email).getByLabel('Yeni e-posta').fill(seedBoardUser.email);
  await card(page, user.email).getByRole('button', { name: 'E-postayı değiştir' }).click();
  await expect(page.getByText('geçersiz veya zaten kullanılıyor')).toBeVisible();

  const email = `yeni-${user.email}`;
  await card(page, user.email).getByLabel('Yeni e-posta').fill(email);
  await card(page, user.email).getByRole('button', { name: 'E-postayı değiştir' }).click();
  await expect(card(page, email)).toBeVisible();
  expect(await isSignedIn(theirs)).toBe(false);
  await signIn(theirs, { ...user, email });

  const before = mailCount();
  await page.reload();
  await card(page, email).getByText('Değiştir', { exact: true }).click();
  await card(page, email).getByRole('button', { name: 'Parolayı sıfırla' }).click();
  await expect(page.getByText('yeni bir bağlantı gönderildi')).toBeVisible();
  expect(await isSignedIn(theirs)).toBe(false);
  await theirs.goto(`${portal}/giris`);
  await theirs.getByLabel('E-posta').fill(email);
  await theirs.getByLabel('Parola').fill(user.password);
  await theirs.getByRole('button', { name: 'Devam et' }).click();
  await expect(theirs.getByText('E-posta veya parola hatalı')).toBeVisible();
  expect((await lastMail(email, before)).link).toContain('/parola/');

  expect(database(`SELECT string_agg(l.action::text, ',' ORDER BY l.id) FROM log_entries l JOIN board_users u ON u.id = l.about_id JOIN board_users b ON b.id = l.by_id WHERE u.email = '${email}' AND b.email = '${seedBoardUser.email}'`))
    .toBe('invited,email-changed,password-reset');
});

test('five wrong passwords close the account for a while, without telling who has one', async ({ page }) => {
  const attempt = async (email: string, password: string) => {
    await page.goto(`${portal}/giris`);
    await page.getByLabel('E-posta').fill(email);
    await page.getByLabel('Parola').fill(password);
    await page.getByRole('button', { name: 'Devam et' }).click();
    return page.locator('[role=status] p').textContent();
  };
  const unknown = await attempt('niemand@example.com', 'x');
  database(`UPDATE board_users SET login_attempts = 4 WHERE email = '${secondBoardUser.email}'`);
  expect(await attempt(secondBoardUser.email, 'the fifth')).toBe(unknown);
  expect(await attempt(secondBoardUser.email, secondBoardUser.password)).toBe(unknown);
  database('UPDATE board_users SET login_attempts = 0, lock_until = NULL');
});

test('after signing in nobody is sent to another website', async ({ page }) => {
  for (const devam of ['https://evil.example', '//evil.example', '/cms.evil.example', '/\\evil.example']) {
    const before = mailCount();
    await page.goto(`${portal}/giris?devam=${encodeURIComponent(devam)}`);
    await page.getByLabel('E-posta').fill(seedBoardUser.email);
    await page.getByLabel('Parola').fill(seedBoardUser.password);
    await page.getByRole('button', { name: 'Devam et' }).click();
    await expect(page).toHaveURL(`${portal}/giris/kod`);
    await giveCode(page, (await lastMail(seedBoardUser.email, before)).code);
    await expect(page).toHaveURL(`${portal}/`);
    await page.context().clearCookies();
  }
});

test('a release invites the first board user, until someone has a password', async ({ page }) => {
  const email = `ilk-${Date.now()}@example.com`;
  const release = (setting = `İlk Yönetici <${email}>`) =>
    execFileSync('pnpm', ['board-user'], {
      encoding: 'utf8',
      env: { ...process.env, FIRST_BOARD_USER: setting, SITE_URL: 'http://localhost:3101', PORTAL_URL: portal, DATABASE_URL: 'postgres://fenerbahce:local@127.0.0.1:5434/fenerbahce_test', PAYLOAD_SECRET: 'only-for-tests', LOCAL_MAIL_FILE: 'test.jsonl' },
    });
  const users = () => database(`SELECT count(*) FROM board_users WHERE email = '${email}' AND role = 'administrator'`);

  expect(release()).toContain('Nobody was invited');
  expect(users()).toBe('0');

  const active = database('SELECT string_agg(id::text, \',\') FROM board_users WHERE password_set_at IS NOT NULL');
  database(`UPDATE board_users SET password_set_at = NULL WHERE id IN (${active})`);
  try {
    release('wrong');
    release();
    const first = (await lastMail(email)).link;
    const before = mailCount();
    release(); // the mail got lost: a new link, not a second user
    const { link } = await lastMail(email, before);
    expect(link).not.toBe(first);
    expect(users()).toBe('1');
    await choosePassword(page, link, 'uzun-bir-parola-1907');
    await expect(page.getByText('Parolan kaydedildi.')).toBeVisible();
    expect(release()).toContain('Nobody was invited');
  } finally {
    database(`UPDATE board_users SET password_set_at = now() WHERE id IN (${active})`);
  }
});
