import { expect, type Page, test } from '@playwright/test';
import { secondBoardUser, seedBoardUser, seedEditor } from '../src/seed/data';
import { database, givePassword, lastMail, mailCount, pick, portal, signIn } from './portal';

const row = (page: Page, text: string) => page.getByRole('listitem').filter({ hasText: text });
const hourly = (page: Page, secret = 'only-for-tests') => page.request.get(`${portal}/api/hourly`, { headers: { authorization: `Bearer ${secret}` } });

test('the board sees what went to whom, and nothing personal stays behind', async ({ page }) => {
  await hourly(page); // makes the reminder of Işıl again when another test removed it
  await signIn(page);
  await page.getByRole('link', { name: 'Mesajlar' }).click();
  await expect(row(page, 'Deniz Örnek')).toHaveCount(1); // asked for twice with one cause
  await expect(row(page, 'Deniz Örnek')).toContainText('Gönderildi');
  await expect(row(page, 'Tolga Eski')).toContainText('Gönderilemedi');
  await expect(row(page, 'Tolga Eski')).toContainText('Bu adres yok');
  expect(database("SELECT count(*) FROM sent_messages WHERE status = 'sent' AND text <> ''")).toBe('0');
  expect((await lastMail('deniz@example.com')).subject).toBe('Welkom Deniz!');

  const api = await (await page.request.get(`${portal}/api/sent-messages?limit=100`, { headers: { origin: portal } })).text();
  expect(api).toContain('Işıl');
  expect(api).not.toContain('/odeme/');
  expect((await page.request.post(`${portal}/api/sent-messages`, { headers: { origin: portal }, data: { name: 'x' } })).status()).toBe(403);

  await page.getByLabel('Ad veya e-posta').fill('tolga');
  await page.getByRole('button', { name: 'Ara' }).click();
  await expect(row(page, 'Tolga Eski')).toBeVisible();
  await expect(row(page, 'Deniz Örnek')).toHaveCount(0);
});

test('a message for someone without email is sent by hand with WhatsApp', async ({ page }) => {
  await signIn(page);
  await page.goto(`${portal}/mesajlar?durum=by-hand&kisi=Deneme`);
  const link = row(page, 'Işıl Deneme').getByRole('link', { name: 'WhatsApp’ta aç' });
  const url = new URL((await link.getAttribute('href'))!);
  expect(url.pathname).toBe('/32470000000');
  expect(url.searchParams.get('text')).toContain('/tr/odeme/');
  await row(page, 'Işıl Deneme').getByRole('button', { name: 'Gönderdim' }).click();
  await expect(page.getByText('Mesaj bulunamadı.')).toBeVisible();
  expect(database("SELECT status || ':' || text FROM sent_messages WHERE name = 'Işıl Deneme'")).toBe('sent:');
  expect(database("SELECT count(*) FROM log_entries WHERE collection = 'sent-messages' AND action = 'changed' AND by_id IS NOT NULL")).toBe('1');
});

test('the board changes the words, with a preview and a warning, and the next message uses them', async ({ page }) => {
  await signIn(page);
  await page.goto(`${portal}/cms/globals/messages?locale=nl`);
  await page.locator('.collapsible-field').filter({ has: page.getByText('Hoş geldin', { exact: true }) }).getByRole('button').first().click();
  const [text, preview] = [page.locator('#field-welcomeText'), page.getByRole('region', { name: 'Hoş geldin: önizleme' })];
  await expect(text).toHaveValue(/Je lidnummer is \{no\}/);
  await expect(preview).toContainText('Je lidnummer is BFBD12');

  await text.fill('Dag {isim}');
  await expect(page.getByText('Uyarı: {isim} bilinmiyor')).toBeVisible();
  await page.getByRole('button', { name: 'Kaydet' }).click();
  await expect(page.getByText('Bilinmeyen alan: {isim}').first()).toBeVisible();
  expect(database('SELECT count(*) FROM messages_locales WHERE welcome_text IS NOT NULL')).toBe('0');

  await text.fill('Hallo {ad}, van het bestuur.');
  await expect(preview).toContainText('Hallo Deniz, van het bestuur.');
  await page.getByRole('button', { name: 'Kaydet' }).click();
  await expect.poll(() => database("SELECT welcome_text FROM messages_locales WHERE _locale = 'nl'")).toBe('Hallo {ad}, van het bestuur.');

  const before = mailCount();
  await page.goto(`${portal}/mesajlar`);
  await page.getByText('Kendine deneme gönder').click();
  await pick(page, 'message', 'welcome');
  await pick(page, 'language', 'nl');
  await page.getByRole('button', { name: 'Deneme gönder' }).click();
  await expect(page.getByText(`Deneme ${seedBoardUser.email} adresine gönderiliyor.`)).toBeVisible();
  expect((await lastMail(seedBoardUser.email, before)).text).toBe('Hallo Deniz, van het bestuur.');
});

test('what could not be sent goes out later, once, and only for who knows the secret', async ({ page }) => {
  await page.goto(portal);
  expect((await hourly(page, 'wrong')).status()).toBe(404);
  expect((await page.request.get(`${portal}/api/hourly`)).status()).toBe(404);

  const add = (cause: string, next: string) => database(`INSERT INTO sent_messages (cause, message, language, name, email, status, subject, text, attempts, next_attempt_at) VALUES ('${cause}', 'renewed', 'tr', 'Geç Kalan', '${cause}@example.com', 'waiting', 'Konu', 'Metin', 1, ${next})`);
  await hourly(page); // the reminders that are due today go first
  for (let i = 0; i < 5; i++) add(`gec-${i}`, 'now()');
  add('sonra', "now() + interval '1 hour'");
  const before = mailCount();
  const answers = await Promise.all([1, 2, 3].map(() => hourly(page)));
  expect(answers.map((answer) => answer.status())).toEqual([204, 204, 204]);
  expect(mailCount()).toBe(before + 5);
  expect(database("SELECT count(*) FROM sent_messages WHERE cause LIKE 'gec-%' AND status = 'sent'")).toBe('5');
  expect(database("SELECT status FROM sent_messages WHERE cause = 'sonra'")).toBe('waiting');

  await signIn(page);
  await page.goto(`${portal}/mesajlar?durum=failed`);
  await row(page, 'Tolga Eski').getByRole('button', { name: 'Tekrar gönder' }).click();
  await expect.poll(() => database("SELECT status::text || attempts FROM sent_messages WHERE name = 'Tolga Eski'")).toBe('failed1');
});

test('each role sees only its part', async ({ page, browser }) => {
  await signIn(page, secondBoardUser);
  await page.goto(`${portal}/mesajlar`);
  await expect(page.getByRole('heading', { name: 'Mesajlar' })).toBeVisible();
  await expect(page.getByText('Kendine deneme gönder')).toHaveCount(0);

  const editor = await (await browser.newContext()).newPage();
  await signIn(editor, seedEditor);
  await expect(editor.getByRole('link', { name: 'Mesajlar' })).toHaveCount(0);
  await editor.goto(`${portal}/mesajlar`);
  await expect(editor.getByRole('heading', { name: 'Mesajlar', exact: true })).toHaveCount(0);
  expect((await editor.request.get(`${portal}/api/sent-messages`, { headers: { origin: portal } })).status()).toBe(403);
});

test('the board can also change the words of the sign-in code', async ({ page }) => {
  await signIn(page);
  await page.request.post(`${portal}/api/globals/messages`, { headers: { origin: portal }, data: { boardCodeSubject: 'Kodun {kod}' } });
  const refused = await page.request.post(`${portal}/api/globals/messages`, { headers: { origin: portal }, data: { boardCodeText: 'Kod yok' } });
  expect(refused.status()).toBe(400);
  await page.context().clearCookies();
  const before = mailCount();
  await givePassword(page);
  expect((await lastMail(seedBoardUser.email, before)).subject).toMatch(/^Kodun \d{6}$/);
});
