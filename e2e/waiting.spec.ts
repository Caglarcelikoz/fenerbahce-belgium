import { expect, type Page, test } from '@playwright/test';
import { secondBoardUser, seedEditor } from '../src/seed/data';
import { EXAMPLE_NUMBERS, exampleWorkbook } from '../src/seed/workbook';
import { type Area, AREA_NAMES, type Level } from '../src/shared/roles/roles';
import { choose, database, mailCount, pick, portal, signIn } from './portal';

// The old member list: from the workbook to a list, and from there one by one to the members.

const FIRST = 8001; // far from the numbers that other tests use
const list = `${portal}/uyeler/aktarim`;
const waiting = (name: string) => database(`SELECT id FROM waiting_members WHERE first_name = '${name}'`);
const member = (name: string, what: string) => database(`SELECT ${what} FROM members WHERE first_name = '${name}' AND member_number >= ${FIRST}`);
const payment = (name: string, what: string) => database(`SELECT ${what} FROM payments p LEFT JOIN membership_periods m ON m.id = p.period_id WHERE p.member_id = ${member(name, 'id')}`);
const upload = (page: Page, file = exampleWorkbook(FIRST)) => page.locator('input[type=file]').setInputFiles({ name: 'uyeler.xlsx', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', buffer: file });
const confirm = (page: Page) => page.getByRole('button', { name: 'Onayla, üye yap' }).click();

function giveBoard(levels: Partial<Record<Area, Level>>) {
  const all = Object.fromEntries(AREA_NAMES.map((area) => [area, levels[area] ?? 'none']));
  database(`DELETE FROM role_levels; INSERT INTO role_levels (levels) VALUES ('${JSON.stringify({ 'board-member': all })}')`);
}
test.afterEach(() => { database('DELETE FROM role_levels'); });
test.describe.configure({ mode: 'serial' });

test('the board first sees what is in the file; nobody is a member yet', async ({ page }) => {
  await signIn(page);
  const [members, messages] = [database('SELECT count(*) FROM members'), database('SELECT count(*) FROM sent_messages')];
  await page.goto(list);
  await upload(page, Buffer.from('no workbook'));
  await expect(page.getByText('Bu dosya okunamadı.')).toBeVisible();

  await upload(page);
  await expect(page.getByText('8 numaralı üye bulundu')).toBeVisible();
  await expect(page.getByText('8 yeni kişi listeye alınacak, 4 kişide bakılacak bir nokta var')).toBeVisible();
  expect(database('SELECT count(*) FROM waiting_members')).toBe('0');

  await page.getByRole('button', { name: '8 kişiyi listeye al' }).click();
  await expect(page.getByText('8 kişi listeye alındı.')).toBeVisible();
  expect(database('SELECT count(*) FROM members')).toBe(members);
  expect(database('SELECT count(*) FROM sent_messages')).toBe(messages);
  await expect(page.getByRole('navigation', { name: 'Listenin durumu' })).toContainText('8Onay bekliyor');

  // The numbers are sealed, and the log only knows how many people came in.
  const everything = database('SELECT row_to_json(w) FROM waiting_members w') + database('SELECT row_to_json(l) FROM log_entries l');
  for (const number of Object.values(EXAMPLE_NUMBERS)) expect(everything).not.toContain(number);
  expect(database("SELECT details FROM log_entries WHERE action = 'members-imported'")).toBe('8');

  await choose(page, 'Kontrol', 'Bakılacak nokta var');
  await expect(page.getByText('4 kişi bulundu.')).toBeVisible();
});

test('confirming makes the member with the own number and payment, and goes on to the next', async ({ page }) => {
  const mails = mailCount();
  await signIn(page);
  await page.goto(list);
  await page.getByRole('link', { name: 'Sıradaki kişiye bak' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Deniz Kaptan');
  await expect(page.getByLabel('Tutar (€)')).toHaveValue('100');
  await expect(page.getByLabel('Şehir')).toHaveValue('Brussel');
  await confirm(page);
  await expect(page.getByText('Deniz Kaptan üye oldu.')).toBeVisible();
  expect(member('Deniz', "member_number, fee_type, valid_until::date, congress_number, country, account_status")).toBe(`${FIRST}|board|2027-04-14|12345|BE|none`);
  expect(payment('Deniz', 'amount, support, method, paid_on::date, m.starts_on::date, m.ends_on::date')).toBe('100|0|bank|2026-04-15|2026-04-15|2027-04-14');
  expect(database(`SELECT details IS NULL AND sealed IS NULL AND state = 'confirmed' FROM waiting_members WHERE member_number = ${FIRST}`)).toBe('t'); // nothing stays behind twice

  // More than the fee is support. The board sees the numbers, can correct them, and the log says who looked.
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Derya Sarı & Lacivert');
  await expect(page.getByLabel('T.C. kimlik no')).toHaveCount(0);
  await page.getByRole('button', { name: 'Numaraları göster' }).click();
  await expect(page.getByLabel('T.C. kimlik no')).toHaveValue(EXAMPLE_NUMBERS.turkish);
  await expect(page.getByLabel('Passolig no')).toHaveValue(EXAMPLE_NUMBERS.turkish);
  expect(database(`SELECT count(*) FROM log_entries WHERE action = 'identity-opened' AND collection = 'waiting-members' AND record = '${waiting('Derya')}'`)).toBe('1');
  await page.getByLabel('T.C. kimlik no').fill('');
  await page.getByLabel('Belçika kimlik no').fill('12345678901');
  await confirm(page);
  await expect(page.getByText('Bu numara doğru değil.', { exact: false })).toBeVisible();
  await expect(page.getByLabel('Belçika kimlik no')).toHaveValue('12345678901');
  await page.getByLabel('Belçika kimlik no').fill(EXAMPLE_NUMBERS.belgian);
  await confirm(page);
  await expect(page.getByText('Derya Sarı & Lacivert üye oldu.')).toBeVisible();
  expect(payment('Derya', 'amount, support, method')).toBe('60|10|unknown');
  expect(database(`SELECT string_agg(kind::text, ',' ORDER BY kind::text) FROM identity_records WHERE member_id = ${member('Derya', 'id')}`)).toBe('belgian-number,passolig-number');
  await page.goto(`${portal}/uyeler/${member('Derya', 'id')}`);
  await expect(page.locator('#odemeler')).toContainText('Yöntem bilinmiyor');
  const passolig = page.getByRole('heading', { name: 'Passolig no' }).locator('../..');
  await passolig.getByRole('button', { name: 'Göster' }).click();
  await expect(passolig.getByText(EXAMPLE_NUMBERS.turkish)).toBeVisible();

  // Nobody opened these, so they move along as they are. Nobody knows the day: until the end of 2026, and it is not shown as if it were a day.
  await page.goto(`${list}/${waiting('Umut')}`);
  await expect(page.getByText('Ödeme tarihi yok.')).toBeVisible();
  await confirm(page);
  await expect(page.getByText('Umut Tarihsiz üye oldu.')).toBeVisible();
  expect(member('Umut', 'valid_until::date')).toBe('2026-12-31');
  expect(database(`SELECT kind FROM identity_records WHERE member_id = ${member('Umut', 'id')}`)).toBe('document-number');
  await page.goto(`${portal}/uyeler/${member('Umut', 'id')}`);
  await expect(page.locator('#odemeler')).toContainText('2026, tarih yok');

  // Who did not pay keeps the number and is over, also without a period.
  await page.goto(`${list}/${waiting('Toprak')}`);
  await expect(page.getByText('Kimlik numarası tanınmadı', { exact: false })).toBeVisible();
  await confirm(page);
  await expect(page.getByText('Toprak Ödemedi üye oldu.')).toBeVisible();
  await page.goto(`${portal}/uyeler/${member('Toprak', 'id')}`);
  await expect(page.locator('main').getByText('Süresi doldu')).toBeVisible();

  await page.goto(`${list}/${waiting('Çınar')}`);
  await confirm(page);
  await expect(page.getByText('Çınar Küçük üye oldu.')).toBeVisible();
  expect(member('Çınar', `member_number = ${FIRST + 4} AND valid_until IS NULL AND (SELECT count(*) FROM payments p WHERE p.member_id = members.id) = 0`)).toBe('t');
  expect(mailCount()).toBe(mails + 1); // only the sign-in code
  expect(database(`SELECT count(*) FROM sent_messages WHERE member_id IN (SELECT id FROM members WHERE member_number >= ${FIRST})`)).toBe('0');
});

test('mistakes stay on the screen, and a number belongs to one person', async ({ page }) => {
  await signIn(page);
  await page.goto(`${list}/${waiting('Evren')}`);
  await page.getByLabel('Şehir').fill('Gent');
  await confirm(page);
  await expect(page.getByText('beklenen tutar 80 €')).toBeVisible();
  await expect(page.getByLabel('Şehir')).toHaveValue('Gent');
  await page.getByLabel('Üye numarası', { exact: true }).fill(String(FIRST));
  await page.getByLabel('Aidattan az olsa da tam ödeme say').check();
  await confirm(page);
  await expect(page.getByText(`BFBD${FIRST} numarası başkasında: Deniz Kaptan.`)).toBeVisible();
  await page.getByLabel('Üye numarası', { exact: true }).fill(String(FIRST + 7)); // of someone who still waits
  await confirm(page);
  await expect(page.getByText('numarası başkasında: Bulut Vazgeçti.')).toBeVisible();
  await page.getByLabel('Üye numarası', { exact: true }).fill(String(FIRST + 5));
  await pick(page, 'feeType', 'youth');
  await page.getByLabel('Ödeme tarihi').fill('2026-10-02');
  await confirm(page);
  await expect(page.getByText('Evren Eksik üye oldu.')).toBeVisible();
  expect(member('Evren', 'fee_type, valid_until::date, city')).toBe('youth|2027-10-01|GENT');

  // Without a last name there is no member.
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Yağmur');
  await page.getByLabel('Soyad').fill('   ');
  await confirm(page);
  await expect(page.getByText('Bu alanı doldur.')).toBeVisible();
  await expect(page.getByLabel('Soyad')).toBeFocused();
  await expect(page.getByLabel('Soyad')).toHaveAccessibleDescription('Bu alanı doldur.');
  await page.getByLabel('Soyad').fill('Y');
  await expect(page.getByText('Bu alanı doldur.')).toHaveCount(0);
});

test('someone can be left out and come back; the number stays taken', async ({ page }) => {
  await signIn(page);
  await page.goto(`${list}/${waiting('Bulut')}`);
  await page.locator('summary', { hasText: 'Üye yapma' }).click();
  await page.getByLabel('Neden').fill('Artık üye olmak istemiyor');
  await page.getByRole('button', { name: 'Üye yapma', exact: true }).click();
  await expect(page.getByText('Artık üye olmak istemiyor')).toBeVisible();

  // A new child gets a number at once: after the whole list, not in between.
  const { doc } = await (await page.request.post(`${portal}/api/members`, { headers: { origin: portal }, data: { firstName: 'Yeni', lastName: 'Çocuk', feeType: 'child' } })).json();
  expect(doc.memberNumber).toBe(FIRST + 8);

  // The same file again changes nothing.
  await page.goto(list);
  await upload(page);
  await expect(page.getByText('8 kişi zaten listede; onlar değişmez')).toBeVisible();
  await expect(page.getByRole('button', { name: /listeye al$/ })).toHaveCount(0);
  await page.goto(`${list}/${waiting('Bulut')}`);
  await page.getByRole('button', { name: 'Yeniden sıraya al' }).click();
  await expect(page.getByRole('button', { name: 'Onayla, üye yap' })).toBeVisible();
});

test('only who may edit members and payments decides; the API gives nothing away', async ({ page }) => {
  const person = waiting('Bulut');
  giveBoard({ members: 'edit', payments: 'view' });
  await signIn(page, secondBoardUser);
  await page.goto(`${list}/${person}`);
  await expect(page.getByText('Yalnızca üyeleri ve ödemeleri düzenleyebilen biri onaylayabilir.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Onayla, üye yap' })).toHaveCount(0);
  const answer = await page.request.get(`${portal}/api/waiting-members/${person}`);
  expect(await answer.text()).not.toContain('sealed');
  for (const [path, method] of [[`/${person}`, 'PATCH'], [`/${person}`, 'DELETE'], ['', 'POST']]) expect((await page.request.fetch(`${portal}/api/waiting-members${path}`, { method, headers: { origin: portal }, data: { state: 'confirmed', memberNumber: 1 } })).status()).toBe(403);

  giveBoard({ members: 'edit', payments: 'edit', identity: 'view' });
  await page.goto(`${list}/${person}`);
  await expect(page.getByRole('button', { name: 'Onayla, üye yap' })).toBeVisible();
  await expect(page.getByText('Yalnızca yöneticiler açabilir.')).toBeVisible();
  await expect(page.getByRole('button', { name: /^Numara/ })).toHaveCount(0);

  giveBoard({ members: 'edit' });
  expect((await page.goto(list))?.status()).toBe(404);
  expect((await page.request.get(`${portal}/api/waiting-members/${person}`)).status()).toBe(403);
});

test('a content editor does not see the list', async ({ page }) => {
  await signIn(page, seedEditor);
  expect((await page.goto(list))?.status()).toBe(404);
  await expect(page.getByRole('link', { name: 'Excel listesi' })).toHaveCount(0);
});
