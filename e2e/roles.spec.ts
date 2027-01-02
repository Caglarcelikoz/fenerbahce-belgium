import { readFileSync } from 'node:fs';
import { type Browser, expect, type Page, test } from '@playwright/test';
import { secondBoardUser, seedBoardUser, seedEditor } from '../src/seed/data';
import { AREA_NAMES, type Area, type Level } from '../src/shared/roles/roles';
import { choose, database, giveCode, givePassword, invite, mailCount, pick, portal, sessionCookie, signIn } from './portal';

const api = (page: Page, path: string, method = 'GET', data?: object) => page.request.fetch(`${portal}/api${path}`, { method, headers: { origin: portal }, data });
const status = async (...call: Parameters<typeof api>) => (await api(...call)).status();
const fresh = async (browser: Browser) => (await browser.newContext()).newPage();
const idOf = (email: string) => database(`SELECT id FROM board_users WHERE email = '${email}'`);
const aMember = () => database('SELECT min(id) FROM members');

/** Saves levels for the content editor; the areas left out give nothing. */
function giveEditor(levels: Partial<Record<Area, Level>>) {
  const all = Object.fromEntries(AREA_NAMES.map((area) => [area, levels[area] ?? 'none']));
  database(`DELETE FROM role_levels; INSERT INTO role_levels (levels) VALUES ('${JSON.stringify({ 'content-editor': all })}')`);
}

test.afterEach(() => {
  database(`DELETE FROM role_levels; UPDATE board_users SET role = 'administrator', blocked_at = NULL WHERE email = '${seedBoardUser.email}'`);
  database(`UPDATE board_users SET role = 'board-member', blocked_at = NULL, member_id = NULL WHERE email = '${secondBoardUser.email}'`);
  database(`UPDATE board_users SET role = 'content-editor', blocked_at = NULL, member_id = NULL WHERE email = '${seedEditor.email}'`);
});

test('the API follows the level for members: none, view, edit', async ({ page }) => {
  await signIn(page, seedEditor);
  const id = aMember();
  const person = { firstName: 'Deneme', lastName: 'Rol' };
  const calls = async () => [
    await status(page, '/members'), await status(page, `/members/${id}`), await status(page, '/members/count'),
    await status(page, `/members/${id}`, 'PATCH', { firstName: 'Deniz' }), await status(page, '/members', 'POST', person),
    await status(page, '/members?where[lastName][equals]=Rol', 'DELETE'),
  ];
  giveEditor({ content: 'edit' });
  expect(await calls()).toEqual([403, 403, 403, 403, 403, 403]);
  giveEditor({ members: 'view' });
  expect(await calls()).toEqual([200, 200, 200, 403, 403, 403]);
  giveEditor({ members: 'edit' });
  expect(await calls()).toEqual([200, 200, 200, 200, 201, 200]);
  // Every other area together opens no member.
  giveEditor(Object.fromEntries(AREA_NAMES.filter((area) => area !== 'members').map((area) => [area, 'edit'])));
  expect(await calls()).toEqual([403, 403, 403, 403, 403, 403]);
});

test('the API follows the level for users, roles and the log: none, view', async ({ page }) => {
  await signIn(page, seedEditor);
  const other = idOf(seedBoardUser.email);
  const reads = async () => [await status(page, `/board-users/${other}`), await status(page, '/log-entries'), await status(page, '/globals/role-levels')];
  const writes = async () => [
    await status(page, `/board-users/${idOf(seedEditor.email)}`, 'PATCH', { role: 'administrator' }), await status(page, '/board-users', 'POST', { name: 'x', email: 'x@example.com', password: 'x', role: 'administrator' }),
    await status(page, '/globals/role-levels', 'POST', { levels: {} }), await status(page, '/log-entries', 'POST', { action: 'invited' }),
    await status(page, '/log-entries?where[id][exists]=true', 'PATCH', { action: 'invited' }), await status(page, '/log-entries?where[id][exists]=true', 'DELETE'),
  ];
  giveEditor({});
  expect(await reads()).toEqual([404, 403, 403]);
  expect(await writes()).toEqual(Array(6).fill(403));
  giveEditor({ system: 'view' });
  expect(await reads()).toEqual([200, 200, 200]);
  expect(await writes()).toEqual(Array(6).fill(403));
  giveEditor({ system: 'edit' }); // even when someone wrote this into the database
  expect(await reads()).toEqual([404, 403, 403]);
  expect(database(`SELECT role FROM board_users WHERE email = '${seedEditor.email}'`)).toBe('content-editor');
});

test('a content editor reaches no member through a relation, search or server function', async ({ page, browser }) => {
  const id = aMember();
  database(`UPDATE board_users SET member_id = ${id} WHERE email = '${seedEditor.email}'`);
  const lastName = database(`SELECT last_name FROM members WHERE id = ${id}`);

  // Someone has this member open, which Payload keeps in a table of its own.
  const other = await fresh(browser);
  await signIn(other);
  await other.goto(`${portal}/cms/collections/members/${id}`);
  await other.locator('#field-firstName').fill('Deniz ');
  await expect.poll(() => database('SELECT count(*) FROM payload_locked_documents')).not.toBe('0');

  const cookie = await signIn(page, seedEditor);
  for (const path of ['/board-users?depth=5', '/board-users/me?depth=5', '/payload-locked-documents?depth=5', '/payload-preferences?depth=5']) {
    expect(await (await api(page, path)).text(), path).not.toContain(lastName);
  }
  for (const path of ['/board-users?where[member.lastName][like]=a', '/board-users?sort=member.lastName&where[member.memberNumber][exists]=true', '/payload-locked-documents?where[document.value.lastName][like]=a']) {
    expect(await status(page, path), path).toBeGreaterThanOrEqual(400);
  }
  for (const path of ['/cms/collections/members', `/cms/collections/members/${id}`, '/cms']) {
    await page.goto(portal + path);
    await expect(page.getByText(lastName)).toHaveCount(0);
    await expect(page.locator('a[href*="collections/members"]')).toHaveCount(0);
  }
  const manifest: { node: Record<string, { filename: string }> } = JSON.parse(readFileSync('.next/server/server-reference-manifest.json', 'utf8'));
  const [action] = Object.entries(manifest.node).find(([, { filename }]) => filename === 'src/app/(portal)/(cms)/layout.tsx')!;
  for (const call of [
    { name: 'table-state', args: { collectionSlug: 'members', enableRowSelections: false, query: { limit: 10 } } },
    { name: 'form-state', args: { collectionSlug: 'members', id: Number(id), operation: 'update', schemaPath: 'members', docPermissions: { fields: true }, docPreferences: { fields: {} }, renderAllFields: true } },
    { name: 'render-list', args: { collectionSlug: 'members' } },
  ]) {
    const answer = await page.request.post(`${portal}/cms`, {
      headers: { cookie: `payload-token=${cookie}`, origin: portal, 'next-action': action, 'content-type': 'text/plain;charset=UTF-8' },
      data: JSON.stringify([call]),
    });
    expect(await answer.text(), call.name).not.toContain(lastName);
  }
});

test('what is outside content stays closed for a content editor, and a board member only looks at the rest', async ({ page }) => {
  await signIn(page, seedEditor);
  const event = database('SELECT min(id) FROM events');
  for (const path of ['/etkinlikler', `/etkinlikler/${event}`, '/mesajlar', '/uyeler/aktarim', '/aidat/sponsorlar', '/maclar', '/basvurular']) {
    await page.goto(portal + path);
    await expect(page.getByRole('heading', { level: 1 }), path).toHaveText('Sayfa bulunamadı');
  }
  expect((await page.request.get(`${portal}/etkinlikler/${event}/csv`, { headers: { origin: portal } })).status()).toBe(404);
  for (const path of ['/event-registrations', '/sent-messages', '/waiting-members', '/sponsor-contributions', '/family-links', '/applications', '/tasks']) expect(await status(page, path), path).toBe(403);
  for (const name of ['Mesajlar', 'Etkinlik kayıtları', 'Excel listesi']) await expect(page.getByRole('link', { name })).toHaveCount(0);

  await page.context().clearCookies();
  await signIn(page, secondBoardUser);
  await page.goto(`${portal}/mesajlar`);
  await expect(page.getByRole('heading', { name: 'Mesajlar' })).toBeVisible();
  await expect(page.getByText('Kendine deneme gönder')).toHaveCount(0);
  await page.goto(`${portal}/aidat/sponsorlar`);
  await expect(page.getByText('Örnek Fırın')).toBeVisible();
  for (const text of ['Değiştir', 'Yeni sponsor ödemesi']) await expect(page.getByText(text)).toHaveCount(0);
  expect(await status(page, '/sponsor-contributions', 'POST', { amount: 1 })).toBe(403);
});

test('menus and pages without access are hidden, and their functions refuse', async ({ page }) => {
  const cookie = await signIn(page, seedEditor);
  await expect(page.getByRole('link', { name: 'İçerik', exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Sistem' })).toHaveCount(0);
  for (const path of ['/sistem', '/sistem/kullanicilar', '/sistem/roller', '/sistem/kayitlar']) {
    await page.goto(portal + path);
    await expect(page.getByRole('heading', { level: 1 }), path).toHaveText('Sayfa bulunamadı');
  }

  giveEditor({ system: 'view' }); // may look, may not change
  const manifest: { node: Record<string, { filename: string }> } = JSON.parse(readFileSync('.next/server/server-reference-manifest.json', 'utf8'));
  const own = Object.entries(manifest.node).filter(([, { filename }]) => filename === 'src/portal/system/actions.ts');
  expect(own).toHaveLength(6);
  const state = () => database('SELECT (SELECT count(*) FROM log_entries), (SELECT string_agg(role::text || email || coalesce(blocked_at::text, \'\'), \',\' ORDER BY id) FROM board_users), (SELECT levels FROM role_levels)');
  const [before, mails] = [state(), mailCount()];
  const fields = { id: idOf(secondBoardUser.email), name: 'x', email: 'x@example.com', role: 'administrator' };
  for (const [action] of own) {
    const answer = await page.request.post(`${portal}/sistem/kullanicilar`, {
      headers: { cookie: `payload-token=${cookie}`, origin: portal, 'next-action': action },
      multipart: { ...Object.fromEntries(Object.entries(fields).map(([name, value]) => [`1_${name}`, value])), 0: '[{},"$K1"]' },
    });
    expect(answer.status()).toBe(404);
  }
  expect(state()).toBe(before);
  expect(mailCount()).toBe(mails);
});

test('screens that may only be viewed show disabled controls', async ({ page }) => {
  await signIn(page, seedEditor);
  giveEditor({ members: 'view', system: 'view' });
  await page.goto(`${portal}/sistem/roller`);
  for (const select of await page.getByRole('combobox').all()) await expect(select).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Kaydet' })).toHaveCount(0);
  await page.goto(`${portal}/sistem/kullanicilar`);
  await expect(page.getByText(seedBoardUser.email)).toBeVisible();
  await expect(page.getByText('Değiştir', { exact: true })).toHaveCount(0);
  await page.goto(`${portal}/cms/collections/members/${aMember()}`);
  await expect(page.locator('#field-firstName')).toBeDisabled();
  await expect(page.locator('#action-save')).toHaveCount(0);
});

test('an administrator changes levels, which count at once and are logged', async ({ page, browser }) => {
  const editor = await fresh(browser);
  await signIn(editor, seedEditor);
  expect(await status(editor, '/members')).toBe(403);

  await signIn(page);
  await page.goto(`${portal}/sistem/roller`);
  const select = page.getByLabel('İçerik editörü: Üyeler ve başvurular');
  await expect(select).toHaveText(/Yok/);
  await select.click();
  await page.getByRole('option', { name: 'Görür' }).click();
  await page.getByRole('button', { name: 'Kaydet' }).click();
  await expect(page.getByText('Yetkiler hemen geçerli')).toBeVisible();
  await expect(select).toHaveText(/Görür/);
  expect(await status(editor, '/members')).toBe(200);

  await page.goto(`${portal}/sistem/kayitlar`);
  await expect(page.locator('main li').first()).toContainText('İçerik editörü, Üyeler ve başvurular: Yok → Görür');
});

const open = async (page: Page, email: string) => {
  await page.goto(`${portal}/sistem/kullanicilar`);
  const card = page.getByRole('listitem').filter({ hasText: email });
  await card.getByText('Değiştir', { exact: true }).click();
  return card;
};
const saveRole = async (page: Page, email: string, role: string) => {
  const card = await open(page, email);
  await pick(card, 'role', role);
  await card.getByRole('button', { name: 'Kaydet' }).click();
  return card;
};

test('one active administrator always remains', async ({ page, browser }) => {
  await signIn(page);
  database(`UPDATE board_users SET role = 'board-member' WHERE role = 'administrator' AND email <> '${seedBoardUser.email}'`);
  // Another administrator who never signed in, or is blocked, does not count.
  database(`UPDATE board_users SET role = 'administrator', blocked_at = now() WHERE email = '${secondBoardUser.email}'`);
  await expect((await saveRole(page, seedBoardUser.email, 'board-member')).getByText('En az bir etkin yönetici kalmalı')).toBeVisible();
  database(`UPDATE board_users SET blocked_at = NULL, password_set_at = NULL WHERE email = '${secondBoardUser.email}'`);
  await expect((await saveRole(page, seedBoardUser.email, 'board-member')).getByText('En az bir etkin yönetici kalmalı')).toBeVisible();
  database(`UPDATE board_users SET password_set_at = now() WHERE email = '${secondBoardUser.email}'`);

  // Two administrators who take the role from each other at the same moment.
  const other = await fresh(browser);
  await signIn(other, secondBoardUser);
  const cards = [await open(page, secondBoardUser.email), await open(other, seedBoardUser.email)];
  for (const card of cards) await pick(card, 'role', 'board-member');
  await Promise.all(cards.map((card) => card.getByRole('button', { name: 'Kaydet' }).click()));
  await expect.poll(() => database("SELECT count(*) FROM board_users WHERE role = 'administrator'")).toBe('1');
  await page.waitForTimeout(500);
  expect(database("SELECT count(*) FROM board_users WHERE role = 'administrator'")).toBe('1');
});

test('blocking works at once, everywhere, until it is undone', async ({ page, browser }) => {
  const [theirs, waiting] = [await fresh(browser), await fresh(browser)];
  await signIn(theirs, secondBoardUser);
  const code = await givePassword(waiting, secondBoardUser);

  await signIn(page);
  const card = await open(page, secondBoardUser.email);
  await card.getByRole('button', { name: 'Engelle' }).click();
  await expect(card.getByText('Engellendi ve oturumları kapatıldı.')).toBeVisible();
  await expect(card.locator('header > span')).toHaveText('Engelli');

  expect(await status(theirs, '/members')).toBe(403);
  await theirs.goto(portal);
  await expect(theirs).toHaveURL(`${portal}/giris`);
  await giveCode(waiting, code);
  await expect(waiting.getByText('Bu kod artık geçerli değil')).toBeVisible();
  expect(await sessionCookie(waiting)).toBeUndefined();
  await theirs.getByLabel('E-posta').fill(secondBoardUser.email);
  await theirs.getByLabel('Parola').fill(secondBoardUser.password);
  await theirs.getByRole('button', { name: 'Devam et' }).click();
  await expect(theirs.getByText('Hesabın kapatıldı')).toBeVisible();
  const mails = mailCount();
  await theirs.goto(`${portal}/parola`);
  await theirs.getByLabel('E-posta').fill(secondBoardUser.email);
  await theirs.getByRole('button', { name: 'Bağlantı gönder' }).click();
  await expect(theirs.getByText('Bu adres kayıtlıysa')).toBeVisible();
  await theirs.waitForTimeout(500);
  expect(mailCount()).toBe(mails);

  await card.getByRole('button', { name: 'Engeli kaldır' }).click();
  await expect(card.locator('header > span')).toHaveText('Etkin');
  await signIn(theirs, secondBoardUser);
});

test('a user is linked to one member record', async ({ page }) => {
  await signIn(page);
  const link = async (email: string) => {
    const card = await open(page, email);
    await pick(card, 'member', aMember());
    await card.getByRole('button', { name: 'Kaydet' }).click();
    return card;
  };
  const card = await link(secondBoardUser.email);
  await expect(card.getByText('Kaydedildi.')).toBeVisible();
  await expect(card.locator('[name=member]')).toHaveValue(aMember());
  await expect((await link(seedEditor.email)).getByText('başka bir kullanıcıya bağlı')).toBeVisible();
});

test('the log tells who changed what, without the contents, and can be filtered', async ({ page }) => {
  await signIn(page, secondBoardUser);
  const created = await (await api(page, '/members', 'POST', { firstName: 'Gizli', lastName: 'Kayıt', memberNumber: 9001 })).json();
  const id = created.doc.id as number;
  await api(page, `/members/${id}`, 'PATCH', { lastName: 'Bambaşka' });
  await api(page, `/members/${id}`, 'PATCH', { lastName: 'Bambaşka' }); // changes nothing
  expect(database(`SELECT string_agg(action::text || coalesce(':' || details, ''), ' ' ORDER BY id) FROM log_entries WHERE record = '${id}'`)).toBe('created changed:lastName');
  expect(database(`SELECT member_number IS NULL FROM members WHERE id = ${id}`)).toBe('t'); // nobody chooses a number
  await api(page, `/members/${id}`, 'DELETE');
  expect(database(`SELECT count(*) FROM log_entries WHERE record = '${id}' AND by_id = ${idOf(secondBoardUser.email)}`)).toBe('3');
  expect(database("SELECT count(*) FROM log_entries l WHERE l::text ~ 'Bambaşka|Gizli|9001'")).toBe('0');

  await page.context().clearCookies();
  await signIn(page);
  await page.goto(`${portal}/sistem/kayitlar`);
  await choose(page, 'Kişi', secondBoardUser.name);
  await choose(page, 'İşlem', 'Değiştirdi');
  await expect(page).toHaveURL(/islem=changed/);
  await expect(page.locator('main li').first()).toContainText(`${secondBoardUser.name} · Değiştirdi · Üye: no. ${id}Soyad`);
  for (const row of await page.locator('main li').allTextContents()) expect(row).toContain(`${secondBoardUser.name} · Değiştirdi`);
  await page.getByRole('button', { name: 'Tarih' }).click();
  await page.getByLabel('Son gün').fill('2020-01-01');
  await page.getByRole('button', { name: 'Uygula' }).click();
  await expect(page.getByRole('button', { name: 'Tarih: 01.01.2020 ve öncesi' })).toBeVisible();
  await expect(page).toHaveURL(/kisi=\d+&islem=changed&ilk=&son=2020-01-01/); // the other filters stay
  await expect(page.getByText('Kayıt bulunamadı.')).toBeVisible();
  const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Brussels' }).format();
  await page.goto(`${portal}/sistem/kayitlar?ilk=${today}&son=${today}&kisi=abc&sayfa=-4`);
  await expect(page.locator('main li').first()).toBeVisible();
});

test('an invitation carries the chosen role', async ({ page }) => {
  await signIn(page);
  const email = `rol-${Date.now()}@example.com`;
  expect(await invite(page, { name: 'Rol Denemesi', email, role: 'content-editor' })).toContain('/parola/');
  expect(database(`SELECT role FROM board_users WHERE email = '${email}'`)).toBe('content-editor');
});
