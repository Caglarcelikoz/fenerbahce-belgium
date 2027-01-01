import { expect, type Page, test } from '@playwright/test';
import sharp from 'sharp';
import { secondBoardUser, seedBoardUser } from '../src/seed/data';
import { apply, field } from './apply';
import { database, lastMail, mailCount, portal, signIn } from './portal';

const REFERENCES = { referenceName0: 'Bir Kimse', referenceContact0: 'bir-kimse@example.com', referenceName1: 'Baska Kimse', referenceContact1: 'baska-kimse@example.com' };
const MINE = "(SELECT id FROM applications WHERE email LIKE 'karar-%')";

test.afterAll(() => {
  database(`UPDATE board_users SET role = 'board-member' WHERE email = '${secondBoardUser.email}'`);
  database('UPDATE application_form SET approvals = 1');
  database(`DELETE FROM application_references WHERE application_id IN ${MINE}`);
  database(`DELETE FROM private_files WHERE application_id IN ${MINE} OR member_id IN (SELECT id FROM members WHERE last_name = 'Karar')`);
  for (const table of ['payments', 'membership_periods', 'identity_records', 'member_sessions', 'member_codes']) database(`DELETE FROM ${table} WHERE member_id IN (SELECT id FROM members WHERE last_name = 'Karar')`);
  database("DELETE FROM members WHERE last_name = 'Karar'");
});

const vouched = (id: number) => database(`UPDATE application_references SET state = 'confirmed' WHERE application_id = ${id}`);
const decision = (page: Page) => page.locator('#karar');
const check = (page: Page, text: string) => decision(page).getByRole('listitem').filter({ hasText: text });
const approveButton = (page: Page) => page.getByRole('button', { name: 'Başvuruyu onayla' });
const mailsOf = (message: string, id: number) => database(`SELECT count(*) FROM sent_messages WHERE cause = '${message}:${id}'`);

async function checkAll(page: Page) {
  await page.getByRole('button', { name: 'Kontrol ettim, sil' }).click();
  await expect(check(page, 'Kimlik: ad ve').getByText('Deneme Yönetici')).toBeVisible();
  for (const text of ['Fotoğraf üye kartı', 'Bilgiler tam']) {
    await check(page, text).getByRole('button', { name: 'Kontrol ettim' }).click();
    await expect(check(page, text).getByText('Deneme Yönetici')).toBeVisible();
  }
}

test('from application to member: two approvals, payment and welcome', async ({ page, browser }) => {
  let before = mailCount();
  const id = await apply(page, 'karar-bir@example.com', { ...REFERENCES, lastName: 'Karar', phone: '0470 81 81 81' });
  database('UPDATE application_form SET approvals = 2');
  await signIn(page);
  await page.goto(`${portal}/basvurular/${id}`);
  await expect(decision(page).getByText('2 referans onayı eksik.')).toBeVisible();
  await expect(approveButton(page)).toHaveCount(0);
  vouched(id);
  await checkAll(page);
  expect(database(`SELECT count(*) FROM private_files WHERE application_id = ${id} AND kind = 'identity'`)).toBe('0');

  // The same person never counts twice, also not from a page that was opened earlier.
  const stale = await page.context().newPage();
  await stale.goto(`${portal}/basvurular/${id}`);
  await expect(approveButton(stale)).toBeVisible();
  await approveButton(page).click();
  await expect(page.getByText('1 / 2 onay: Deneme Yönetici')).toBeVisible();
  await approveButton(stale).click();
  await expect(stale.getByText('Sen onayladın. Başka bir yönetici de onaylamalı.')).toBeVisible();
  expect(database(`SELECT count(*) FROM applications_approvals WHERE _parent_id = ${id}`)).toBe('1');
  expect(database(`SELECT state FROM applications WHERE id = ${id}`)).toBe('open');

  // A board member prepares, but only an administrator decides.
  database(`UPDATE board_users SET role = 'board-member' WHERE email = '${secondBoardUser.email}'`);
  const second = await (await browser.newContext()).newPage();
  await signIn(second, secondBoardUser);
  await second.goto(`${portal}/basvurular/${id}`);
  await expect(second.getByText('Yalnızca yöneticiler karar verebilir.')).toBeVisible();
  await expect(approveButton(second)).toHaveCount(0);
  await expect(second.getByText('Reddet', { exact: true })).toHaveCount(0);

  database(`UPDATE board_users SET role = 'administrator' WHERE email = '${secondBoardUser.email}'`);
  await second.reload();
  const late = await second.context().newPage();
  await late.goto(`${portal}/basvurular/${id}`);
  before = mailCount();
  await approveButton(second).click();
  await expect(second.getByRole('link', { name: 'Üye sayfasını aç' })).toBeVisible();
  await approveButton(late).click();
  await expect(late.getByRole('link', { name: 'Üye sayfasını aç' })).toBeVisible();
  const member = Number(database(`SELECT member_id FROM applications WHERE id = ${id}`));
  expect(database("SELECT count(*) FROM members WHERE last_name = 'Karar'")).toBe('1');
  expect(database(`SELECT fee_type, account_status, member_number IS NULL, valid_until IS NULL FROM members WHERE id = ${member}`)).toBe('standard|active|t|t');
  const payment = await lastMail('karar-bir@example.com', before);
  expect(payment.text).toContain('80 €');
  expect(payment.text).toMatch(/\+\+\+\d{3}\/\d{4}\/\d{5}\+\+\+/);
  expect(payment.link).toContain('/tr/odeme/');
  expect(mailsOf('approved', id)).toBe('1');
  expect(database(`SELECT count(*) FROM tasks WHERE link = '/basvurular/${id}' AND NOT done`)).toBe('0');

  // Photo and number went along, and the number still opens.
  await page.goto(`${portal}/uyeler/${member}`);
  await expect(page.getByText('Ödeme bekliyor').first()).toBeVisible();
  expect((await page.request.get(`${portal}/uyeler/${member}/foto`)).status()).toBe(200);
  await page.getByRole('button', { name: 'Göster' }).click();
  await expect(page.getByText(/100\s?000\s?001\s?46/)).toBeVisible();
  expect(database(`SELECT (SELECT count(*) FROM identity_records WHERE application_id = ${id}) + (SELECT count(*) FROM private_files WHERE application_id = ${id})`)).toBe('0');

  // The first payment makes them a member and welcomes them once, with the way to sign in.
  before = mailCount();
  const pay = page.getByRole('form', { name: 'Ödeme gir' });
  await pay.getByLabel('Tutar (€)').fill('80');
  await pay.getByRole('button', { name: 'Ödemeyi onayla' }).click();
  await expect(page.getByText(/Ödeme onaylandı\. BFBD\d+/)).toBeVisible();
  const welcome = await lastMail('karar-bir@example.com', before);
  expect(welcome.subject).toBe('Hoş geldin Deniz!');
  expect(welcome.text).toContain(`BFBD${database(`SELECT member_number FROM members WHERE id = ${member}`)}`);
  const visitor = await (await browser.newContext()).newPage();
  await visitor.goto(welcome.link);
  before = mailCount();
  await visitor.getByLabel('E-posta').fill('karar-bir@example.com');
  await visitor.locator('form button').last().click();
  expect((await lastMail('karar-bir@example.com', before)).code).toMatch(/^\d{6}$/);
  expect(mailsOf('welcome', id)).toBe('1');
  database('UPDATE application_form SET approvals = 1');
});

test('someone who was a member completes what is missing and gets the old record back', async ({ page, browser }) => {
  const old = Number(database("INSERT INTO members (first_name, last_name, fee_type, account_status, valid_until, member_number, birth_date, country) VALUES ('Eskiden', 'Karar', 'women', 'none', now() - interval '400 days', 900001, '1988-03-04 12:00+00', 'BE') RETURNING id").split('\n')[0]);
  const id = await apply(page, 'karar-iki@example.com', { ...REFERENCES, firstName: 'Eskiden', lastName: 'Karar', birthDate: '1988-03-04', phone: '0470 82 82 82' });
  vouched(id);
  await signIn(page);
  await page.goto(`${portal}/basvurular/${id}`);
  await checkAll(page);
  await expect(decision(page).getByText('Aynı kişi olup olmadığını seç')).toBeVisible();
  await expect(approveButton(page)).toHaveCount(0);
  await decision(page).getByRole('button', { name: 'Aynı kişi' }).click();
  await expect(approveButton(page)).toBeVisible();

  // Only the photo and the address have to come again, and only those checks are open again.
  let before = mailCount();
  await page.getByText('Eksik bilgi iste').click();
  await page.getByLabel('Fotoğraf', { exact: true }).check();
  await page.getByLabel('Adres', { exact: true }).check();
  await page.getByRole('button', { name: 'Adaya yaz' }).click();
  await expect(decision(page).getByText('Adaydan istendi: Fotoğraf, Adres.')).toBeVisible();
  await expect(check(page, 'Kimlik: ad ve').getByText('Deneme Yönetici')).toBeVisible();
  await expect(check(page, 'Fotoğraf üye kartı').getByText('Deneme Yönetici')).toHaveCount(0);
  const { link } = await lastMail('karar-iki@example.com', before);
  expect(link).toContain('/tr/eksik/');
  const visitor = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  await visitor.goto(link);
  await expect(visitor.getByText('Merhaba Eskiden, yalnızca aşağıdakiler eksik')).toBeVisible();
  await expect(field(visitor, 'email')).toHaveCount(0);
  const send = visitor.getByRole('button', { name: 'Gönder' });
  await send.click();
  await expect(visitor.getByText('Bu alan zorunlu.').first()).toBeVisible();
  await expect(field(visitor, 'address')).toBeFocused();
  await field(visitor, 'address').fill('Yeni Sokak 2');
  await field(visitor, 'postalCode').fill('3500');
  await field(visitor, 'city').fill('Hasselt');
  await expect(field(visitor, 'province')).toHaveValue('BE22');
  await visitor.locator('#portrait').setInputFiles({ name: 'yeni.jpg', mimeType: 'image/jpeg', buffer: await sharp({ create: { width: 800, height: 800, channels: 3, background: '#071330' } }).jpeg().toBuffer() });
  await expect(visitor.getByText('yeni.jpg')).toBeVisible();
  expect(await visitor.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  const again = await visitor.context().newPage();
  await send.click();
  await expect(visitor.getByText('Teşekkürler! Bilgilerini aldık.')).toBeVisible();
  await again.goto(link); // works once
  await expect(again.getByText('Bu bağlantı artık çalışmıyor')).toBeVisible();
  expect(database(`SELECT address, postal_code, city, province, email FROM applications WHERE id = ${id}`)).toBe('Yeni Sokak 2|3500|HASSELT|BE22|karar-iki@example.com');
  expect(database(`SELECT count(*) FROM private_files WHERE application_id = ${id} AND kind = 'portrait'`)).toBe('1');
  expect(database(`SELECT count(*) FROM tasks WHERE link = '/basvurular/${id}' AND title LIKE 'Aday eksik%' AND NOT done`)).toBe('1');

  await page.reload();
  for (const text of ['Fotoğraf üye kartı', 'Bilgiler tam']) {
    await check(page, text).getByRole('button', { name: 'Kontrol ettim' }).click();
    await expect(check(page, text).getByText('Deneme Yönetici')).toBeVisible();
  }
  before = mailCount();
  await approveButton(page).click();
  await expect(page.getByRole('link', { name: 'Üye sayfasını aç' })).toHaveAttribute('href', `/uyeler/${old}`);
  expect(database(`SELECT member_number, fee_type, account_status, email, city FROM members WHERE id = ${old}`)).toBe('900001|standard|active|karar-iki@example.com|HASSELT');
  expect((await lastMail('karar-iki@example.com', before)).text).toContain('80 €');

  // Applying once more while nothing is paid: the address already belongs to this account, so it cannot become a second member.
  const more = await apply(page, 'karar-iki@example.com', { ...REFERENCES, firstName: 'Bambaşka', lastName: 'Karar', birthDate: '1970-01-01', phone: '0470 83 83 83' });
  vouched(more);
  await page.goto(`${portal}/basvurular/${more}`);
  await expect(decision(page).getByText('Aynı e-posta veya telefonla başka başvuru var')).toBeVisible();
  await checkAll(page);
  await approveButton(page).click();
  await expect(page.getByText('Bu e-posta adresi başka bir üyenin hesabında')).toBeVisible();
  expect(database(`SELECT state, member_id IS NULL, (SELECT count(*) FROM identity_records WHERE application_id = ${more}) FROM applications WHERE id = ${more}`)).toBe('open|t|1');
});

test('a refusal is confirmed, and the reason stays inside', async ({ page }) => {
  const id = await apply(page, 'karar-uc@example.com', { ...REFERENCES, lastName: 'Karar', phone: '0470 84 84 84', birthDate: '1979-09-09' });
  await signIn(page, seedBoardUser);
  await page.goto(`${portal}/basvurular/${id}`);
  let before = mailCount();
  await page.getByRole('button', { name: 'Başka referans iste' }).first().click();
  await expect(page.getByText('Yeni referans istendi')).toBeVisible();
  const { link } = await lastMail('karar-uc@example.com', before);
  expect(link).toContain('/tr/referans/');
  before = mailCount();
  await page.getByText('Reddet', { exact: true }).click();
  await page.getByLabel('Neden (yalnızca yönetim görür)').fill('Gizli neden');
  await page.getByRole('button', { name: 'Eminim, başvuruyu reddet' }).click();
  await expect(page.getByText('Gizli neden')).toBeVisible();
  const mail = await lastMail('karar-uc@example.com', before);
  expect(mail.subject).toBe('Başvurun hakkında');
  expect(mail.text).not.toContain('Gizli');
  expect(database(`SELECT state, member_id IS NULL, (SELECT count(*) FROM private_files WHERE application_id = ${id} AND kind = 'identity') FROM applications WHERE id = ${id}`)).toBe('rejected|t|0');
  await expect(page.getByRole('button', { name: 'Başka referans iste' })).toHaveCount(0);
  await page.goto(link);
  await expect(page.getByText('Bu bağlantı artık çalışmıyor')).toBeVisible();

  await page.goto(`${portal}/basvurular`);
  await expect(page.locator(`a[href="/basvurular/${id}"]`)).toHaveCount(0);
  await page.goto(`${portal}/basvurular?durum=rejected`);
  await expect(page.locator(`a[href="/basvurular/${id}"]`)).toBeVisible();
  const text = await (await page.request.get(`${portal}/api/applications/${id}`, { headers: { origin: portal } })).text();
  expect(text).not.toMatch(/"(missingLink|key|source)":/);
  for (const method of ['PATCH', 'DELETE']) expect((await page.request.fetch(`${portal}/api/applications/${id}`, { method, headers: { origin: portal }, data: { state: 'approved' } })).status()).toBe(403);

  // Two years after the decision nothing of this person is left, and not a day earlier.
  const other = database("SELECT count(*) FROM applications WHERE state <> 'rejected'");
  const kept = `SELECT (SELECT count(*) FROM applications WHERE id = ${id}), (SELECT count(*) FROM private_files WHERE application_id = ${id}), (SELECT count(*) FROM identity_records WHERE application_id = ${id}), (SELECT count(*) > 0 FROM application_references WHERE application_id = ${id}), (SELECT count(*) > 0 FROM sent_messages WHERE email = 'karar-uc@example.com')`;
  const hourly = async () => expect((await page.request.get(`${portal}/api/hourly`, { headers: { authorization: 'Bearer only-for-tests' } })).status()).toBe(204);
  database(`UPDATE applications SET decided_at = now() - interval '2 years' + interval '1 day' WHERE id = ${id}`);
  await hourly();
  expect(database(kept)).toBe('1|1|1|t|t');
  const references = database(`SELECT string_agg(id::text, ',') FROM application_references WHERE application_id = ${id}`);
  database(`UPDATE applications SET decided_at = now() - interval '2 years' - interval '1 day' WHERE id = ${id}`);
  await hourly();
  expect(database(kept)).toBe('0|0|0|f|f');
  expect(database(`SELECT (SELECT count(*) FROM application_references WHERE id IN (${references})) + (SELECT count(*) FROM tasks WHERE link = '/basvurular/${id}')`)).toBe('0');
  expect(database(`SELECT count(*) FROM log_entries WHERE action = 'deleted' AND collection = 'applications' AND record = '${id}'`)).toBe('1');
  expect(database("SELECT count(*) FROM applications WHERE state <> 'rejected'")).toBe(other);
});
