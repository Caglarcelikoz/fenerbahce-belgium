import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { expect, type Page, test } from '@playwright/test';
import { secondBoardUser, seedEditor } from '../src/seed/data';
import { AREA_NAMES } from '../src/shared/roles/roles';
import { choose, database, portal, signIn } from './portal';

const row = (page: Page, text: string) => page.locator('main').getByRole('listitem').filter({ hasText: text });
const idOf = (firstName: string) => database(`SELECT id FROM members WHERE first_name = '${firstName}'`);
const editorSees = (level: string) => {
  const levels = Object.fromEntries(AREA_NAMES.map((area) => [area, area === 'members' ? level : 'none']));
  database(`DELETE FROM role_levels; INSERT INTO role_levels (levels) VALUES ('${JSON.stringify({ 'content-editor': levels })}')`);
};
test.afterEach(() => { database('DELETE FROM role_levels'); });

test('the board finds members with search and filters, and downloads what it sees', async ({ page }) => {
  await signIn(page, secondBoardUser);
  await page.getByRole('link', { name: 'Üyeler' }).click();
  await expect(row(page, 'Deniz Örnek')).toContainText('BFBD1');
  await expect(row(page, 'Deniz Örnek')).toContainText('Oost-Vlaanderen');
  await expect(row(page, 'Çağrı Son Gün')).toContainText('ROTTERDAM, Hollanda');
  await expect(row(page, 'Ege Örnek')).toContainText(/BFBD7.*Aktif/); // an exempt child has a number without paying
  await expect(row(page, 'Ümit Ayrılan')).toHaveCount(0);

  const accounts = page.getByRole('navigation', { name: 'Üye hesapları' });
  await accounts.getByRole('link', { name: 'Kontrol bekliyor' }).click();
  await expect(page).toHaveURL(/hesap=waiting/);
  await expect(page.getByText('1 üye bulundu.')).toBeVisible();
  await expect(row(page, 'Çağrı')).toBeVisible();
  await page.getByRole('link', { name: 'Filtreyi temizle' }).click();
  await expect(page).toHaveURL(`${portal}/uyeler`);

  await page.getByLabel('Ad, numara').fill('isil');
  await page.getByRole('button', { name: 'Ara' }).click();
  await expect(row(page, 'Işıl Deneme')).toBeVisible();
  await expect(row(page, 'Deniz Örnek')).toHaveCount(0);
  await page.goto(`${portal}/uyeler?ara=bulunmaz`);
  await expect(page.getByText('0 üye bulundu.')).toBeVisible();

  await page.goto(`${portal}/uyeler`);
  await choose(page, 'Ülke', 'Belçika');
  await choose(page, 'Üye kartı', 'Basılmamış');
  await expect(page).toHaveURL(/ulke=BE.*kart=yok/);

  // With the keyboard, and closing without choosing.
  const status = page.getByRole('button', { name: 'Durum' });
  await status.press('Enter');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Güncel üyeler' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(status).toBeFocused();
  await expect(page.getByRole('group', { name: 'Durum' })).toHaveCount(0);
  await choose(page, 'Durum', 'Aktif');
  await page.getByRole('link', { name: 'Durum filtresini kaldır' }).click();
  await expect(page).toHaveURL(/uyeler\?ulke=BE&kart=yok$/);
  const download = page.waitForEvent('download');
  await page.getByRole('link', { name: 'CSV indir' }).click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/^uyeler-\d{4}-\d\d-\d\d\.csv$/);
  const lines = readFileSync(await file.path(), 'utf8').trim().split('\r\n');
  expect(lines[0]).toContain('"Üye no";"Ad";"Soyad"');
  expect(lines.slice(1).map((line) => line.split(';')[1]).sort()).toEqual(['"Ege"', '"Gül"']);
  expect(database("SELECT details FROM log_entries WHERE action = 'exported' ORDER BY id DESC LIMIT 1")).toBe('2 üye');
});

test('a member record shows everything known, and nothing guessed', async ({ page }) => {
  await signIn(page, secondBoardUser);
  await page.goto(`${portal}/uyeler/${idOf('Deniz')}`);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Deniz Örnek');
  for (const text of ['BFBD1', '19.05.1985', 'Oost-Vlaanderen', 'Felemenkçe', 'Evet, 0000', 'Basıldı', 'Hesap açık']) await expect(page.locator('main').getByText(text, { exact: true }).first(), text).toBeVisible();
  await expect(page.locator('section', { hasText: 'Dönemler' }).getByRole('listitem')).toHaveCount(2);
  await page.goto(`${portal}/uyeler/${idOf('Ömer')}`);
  await expect(page.getByText('İlk ödeme onaylanınca numara alır')).toBeVisible();
  await expect(page.locator('dt', { hasText: 'Ülke' }).locator('+ dd')).toHaveText('Bilinmiyor');
  for (const id of ['999999', 'abc', '1e3', '99999999999999']) {
    await page.goto(`${portal}/uyeler/${id}`);
    await expect(page.getByRole('heading', { level: 1 }), id).toHaveText('Sayfa bulunamadı');
  }
});

test('removing a member asks for a reason, is logged, stops reminders and can be undone', async ({ page }) => {
  const id = idOf('Işıl');
  const reminder = (status: string) => `INSERT INTO sent_messages (cause, message, language, name, status, subject, text, attempts, member_id) VALUES ('test-${status}', 'reminder', 'tr', 'x', '${status}', 'x', 'x', 0, ${id})`;
  database(`${reminder('waiting')}; ${reminder('by-hand')}; ${reminder('sent')}`);
  database(`UPDATE sent_messages SET next_attempt_at = now() + interval '1 day' WHERE cause = 'test-waiting'`);
  await signIn(page, secondBoardUser);
  await page.goto(`${portal}/uyeler/${id}`);
  await page.locator('summary', { hasText: 'Üyelikten çıkar' }).click();
  await page.getByLabel('Neden').fill('  ');
  await page.getByRole('button', { name: 'Üyelikten çıkar' }).click();
  await expect(page.getByText('Kısa bir neden yaz.')).toBeVisible();
  await page.getByLabel('Neden').fill('Taşındı, gizli sebep');
  await page.getByRole('button', { name: 'Üyelikten çıkar' }).click();
  await expect(page.getByText('tarihinde üyelikten çıkarıldı.')).toBeVisible();
  await expect(page.getByText('Taşındı, gizli sebep')).toBeVisible();
  expect(database(`SELECT string_agg(cause, ',') FROM sent_messages WHERE member_id = ${id} AND message = 'reminder'`)).toBe('test-sent');

  await page.getByRole('button', { name: 'Üyeliğe geri al' }).click();
  await expect(page.locator('summary', { hasText: 'Üyelikten çıkar' })).toBeVisible();
  expect(database(`SELECT deactivated_on IS NULL AND deactivation_reason IS NULL AND member_number = 2 FROM members WHERE id = ${id}`)).toBe('t');
  expect(database(`SELECT string_agg(action::text, ',' ORDER BY id) FROM log_entries WHERE collection = 'members' AND record = '${id}'`)).toBe('member-deactivated,member-reactivated');
  expect(database("SELECT count(*) FROM log_entries l WHERE l::text LIKE '%gizli sebep%'")).toBe('0');
  database(`DELETE FROM sent_messages WHERE cause LIKE 'test-%'`);
});

test('payments confirmed at the same moment never give the same number or period', async () => {
  const output = execFileSync('pnpm', ['payload', 'run', 'e2e/confirm-together.ts'], {
    encoding: 'utf8',
    env: { ...process.env, SITE_URL: 'http://localhost:3101', PORTAL_URL: portal, DATABASE_URL: 'postgres://fenerbahce:local@127.0.0.1:5434/fenerbahce_test', PAYLOAD_SECRET: 'only-for-tests' },
  });
  const highest = Number(database("SELECT max(member_number) FROM members WHERE last_name <> 'Deneme Numara'"));
  const { first, children, twice, sentTwice } = JSON.parse(/RESULT (.*)/.exec(output)![1]) as Record<'first' | 'twice', { memberNumber: number; startsOn: string; endsOn: string }[]> & { children: number[]; sentTwice: string[] };
  expect([...first.map(({ memberNumber }) => memberNumber), ...children].sort((a, b) => a - b)).toEqual(Array.from({ length: 12 }, (_, i) => highest + 1 + i));
  expect(new Set(first.map(({ endsOn }) => endsOn))).toEqual(new Set(['2027-03-14']));
  expect(twice.map(({ endsOn }) => endsOn).sort()).toEqual(['2028-03-14', '2029-03-14']);
  expect(sentTwice).toEqual(['fulfilled', 'rejected']);
  database("DELETE FROM payments WHERE member_id IN (SELECT id FROM members WHERE last_name = 'Deneme Numara'); DELETE FROM membership_periods WHERE member_id IN (SELECT id FROM members WHERE last_name = 'Deneme Numara'); DELETE FROM members WHERE last_name = 'Deneme Numara'");
});

test('numbers, periods, account and removal cannot be changed from outside', async ({ page }) => {
  await signIn(page, secondBoardUser);
  const id = idOf('Deniz');
  const call = (path: string, method: string, data?: object) => page.request.fetch(`${portal}/api${path}`, { method, headers: { origin: portal }, data });
  const state = () => database(`SELECT member_number, valid_until, deactivated_on, account_status, (SELECT count(*) FROM membership_periods) FROM members WHERE id = ${id}`);
  const before = state();
  expect((await call(`/members/${id}`, 'PATCH', { memberNumber: 99, validUntil: '2040-01-01', deactivatedOn: '2026-01-01', deactivationReason: 'x', accountStatus: 'none' })).status()).toBe(200);
  for (const [path, method] of [['/membership-periods', 'POST'], ['/membership-periods?where[id][exists]=true', 'PATCH'], ['/membership-periods?where[id][exists]=true', 'DELETE'], [`/members/${id}`, 'DELETE']]) {
    expect((await call(path, method, { member: Number(id), startsOn: '2026-01-01', endsOn: '2040-01-01' })).status(), `${method} ${path}`).toBeGreaterThanOrEqual(400);
  }
  expect(state()).toBe(before);

  // Only Belgium has a province, and a city is always written in capitals.
  const { doc } = await (await call('/members', 'POST', { firstName: 'Yer', lastName: 'Deneme', feeType: 'standard', country: 'BE', province: 'BE33', city: 'Lyon', birthDate: '1990-06-01T22:00:00.000Z' })).json();
  expect(doc).toMatchObject({ province: 'BE33', city: 'LYON', birthDate: '1990-06-02T12:00:00.000Z' });
  expect((await (await call(`/members/${doc.id}`, 'PATCH', { country: 'FR', city: 'Lyon' })).json()).doc).toMatchObject({ province: null, city: 'LYON' });
  expect((await call(`/members/${doc.id}`, 'DELETE')).status()).toBe(200);
});

test('without access there is no member page, and viewing changes nothing', async ({ page }) => {
  await signIn(page, seedEditor);
  const id = idOf('Deniz');
  await expect(page.getByRole('link', { name: 'Üyeler' })).toHaveCount(0);
  for (const path of ['/uyeler', `/uyeler/${id}`]) {
    await page.goto(portal + path);
    await expect(page.getByRole('heading', { level: 1 }), path).toHaveText('Sayfa bulunamadı');
  }
  const csv = await page.request.get(`${portal}/uyeler/csv`, { headers: { origin: portal } });
  expect(csv.status()).toBe(404);
  expect(await csv.text()).not.toContain('Örnek');

  editorSees('view');
  await page.goto(`${portal}/uyeler/${id}`);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Deniz Örnek');
  await expect(page.getByText('Üyelikten çıkar')).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Düzenle' })).toHaveCount(0);

  const cookie = (await page.context().cookies(portal)).find(({ name }) => name === 'payload-token')!.value;
  const manifest: { node: Record<string, { filename: string }> } = JSON.parse(readFileSync('.next/server/server-reference-manifest.json', 'utf8'));
  const own = Object.entries(manifest.node).filter(([, { filename }]) => filename === 'src/portal/members/actions.ts');
  expect(own).toHaveLength(2);
  for (const [action] of own) {
    const answer = await page.request.post(`${portal}/uyeler/${id}`, {
      headers: { cookie: `payload-token=${cookie}`, origin: portal, 'next-action': action },
      multipart: { '1_id': id, '1_reason': 'deneme', 0: '[{},"$K1"]' },
    });
    expect(answer.status()).toBe(404);
  }
  expect(database(`SELECT deactivated_on IS NULL FROM members WHERE id = ${id}`)).toBe('t');
});
