import { expect, type Page, test } from '@playwright/test';
import sharp from 'sharp';
import { secondBoardUser, seedEditor } from '../src/seed/data';
import { database, lastMail, mailCount, pick, portal, signIn } from './portal';

const photo = () => sharp({ create: { width: 3000, height: 4000, channels: 3, background: '#17603A' } }).jpeg().toBuffer();
const files = (page: Page) => ({ portrait: page.locator('#portrait'), copy: page.locator('#copy') });
const count = (email: string) => database(`SELECT count(*) FROM applications WHERE email = '${email}'`);
const field = (page: Page, name: string) => page.locator(`[name="${name}"]`);

async function fillIn(page: Page, email: string, changes: Record<string, string> = {}) {
  const values = {
    firstName: 'Deniz', lastName: 'Başvuran', birthDate: '1990-05-01', email, phone: '0470 00 00 00', address: 'Örnek Sokak 1', postalCode: '2000', city: 'Antwerpen', occupation: 'öğrenci', 'tc-number': '10000000146',
    referenceName0: 'Işıl Deneme', referenceContact0: 'isil@example.com', referenceName1: 'Tolga Eski', referenceContact1: '0470 11 11 11', ...changes,
  };
  for (const [name, value] of Object.entries(values)) await field(page, name).fill(value);
  await pick(page, 'gender', 'male');
}

async function addFiles(page: Page) {
  const { portrait, copy } = files(page);
  await portrait.setInputFiles({ name: 'ben.jpg', mimeType: 'image/jpeg', buffer: await photo() });
  await expect(page.getByText('ben.jpg')).toBeVisible();
  await copy.setInputFiles({ name: 'kimlik.jpg', mimeType: 'image/jpeg', buffer: await photo() });
  await expect(page.getByText('kimlik.jpg')).toBeVisible();
  for (const tick of ['bylaws', 'privacy']) await page.locator(`#${tick}`).check();
}

test('someone applies on a phone, and the board sees it', async ({ browser }) => {
  const page = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  await page.goto('/nl/uye-ol');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Word lid');
  await expect(page.getByRole('note')).toContainText('geen garantie op een ticket');
  await expect(page.getByText('Deze kopie dient alleen om je gegevens te controleren en wordt niet bewaard')).toBeVisible();

  // Map and list are the same choice, with a finger and with the keyboard.
  await page.getByRole('button', { name: 'Limburg' }).click();
  await expect(field(page, 'province')).toHaveValue('BE22');
  await page.getByRole('button', { name: 'Brussel' }).press('Enter');
  await expect(field(page, 'province')).toHaveValue('BE10');
  // The postcode chooses for you, and you can still correct it.
  await field(page, 'postalCode').fill('3500');
  await expect(field(page, 'province')).toHaveValue('BE22');
  await pick(page, 'province', 'BE21');
  await expect(page.getByRole('button', { name: 'Antwerpen' })).toHaveAttribute('aria-pressed', 'true');

  // Nothing filled in: every mistake is shown and the first one has the focus.
  const send = page.getByRole('button', { name: 'Aanvraag versturen' });
  await send.click();
  await expect(field(page, 'firstName')).toBeFocused();
  await expect(field(page, 'firstName')).toHaveAttribute('aria-invalid', 'true');
  expect(await page.getByText('Dit is verplicht.').count()).toBeGreaterThan(8);

  const email = 'basvuru@example.com';
  await fillIn(page, email);
  await expect(page.locator('aside')).toContainText('€ 80');
  await page.getByLabel('Geslacht').click();
  await expect(page.getByRole('option')).toHaveText(['Vrouw', 'Man']);
  await page.getByLabel('Geslacht').press('Escape');
  await pick(page, 'gender', 'female');
  await expect(page.locator('aside')).toContainText('€ 50');
  await page.getByLabel('Je opleiding').fill('Bachelor');

  // A reload keeps what was typed, but nothing about identity.
  await page.reload();
  await expect(field(page, 'firstName')).toHaveValue('Deniz');
  await expect(field(page, 'province')).toHaveValue('BE21');
  await expect(field(page, 'tc-number')).toHaveValue('');
  expect(await page.evaluate(() => JSON.stringify([{ ...sessionStorage }, { ...localStorage }]))).not.toContain('10000000146');
  await field(page, 'tc-number').fill('10000000147');
  await addFiles(page);
  await send.click();
  await expect(field(page, 'tc-number')).toBeFocused();
  await expect(page.getByText('Dit nummer is niet geldig')).toBeVisible();
  await field(page, 'tc-number').fill('10000000146');

  // The answer gets lost on the way. Sending again gives no second application.
  const before = mailCount();
  await page.route('**/nl/uye-ol', async (route) => {
    if (route.request().method() === 'POST') await route.fetch();
    await route.abort();
  });
  await send.click();
  await expect(page.getByText('Versturen is niet gelukt')).toBeVisible();
  await page.unroute('**/nl/uye-ol');
  await send.click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('We hebben je aanvraag');
  await expect(page.getByText('Bedankt Deniz!')).toBeVisible();
  expect(count(email)).toBe('1');
  const mail = await lastMail(email, before);
  expect(mail.subject).toBe('We hebben je aanvraag ontvangen');
  expect(mail.text).toContain('Dag Deniz,');
  await page.reload();
  await expect(field(page, 'firstName')).toHaveValue('');

  const [id, phone, sealed] = database(`SELECT a.id, a.phone, i.sealed FROM applications a JOIN identity_records i ON i.application_id = a.id WHERE a.email = '${email}'`).split('|');
  expect(phone).toBe('+32470000000');
  expect(sealed).not.toContain('10000000146');

  await signIn(page);
  await page.getByRole('link', { name: 'Yeni üyelik başvurusunu incele' }).first().click();
  await expect(page).toHaveURL(new RegExp(`${portal}/basvurular/\\d+`));
  await page.goto(`${portal}/basvurular`);
  await page.getByRole('link', { name: 'Deniz Başvuran' }).first().click();
  await expect(page).toHaveURL(`${portal}/basvurular/${id}`);
  for (const text of ['Antwerpen', 'Örnek Sokak 1, 2000 ANTWERPEN', 'öğrenci', 'Bachelor', 'Eğitim durumun', 'Örnek tüzük, 2007', 'isil@example.com', '+32470111111', '36 yaşında']) await expect(page.getByText(text).first(), text).toBeVisible();
  await expect.poll(() => page.getByRole('img', { name: 'Deniz Başvuran' }).evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
  await page.getByRole('button', { name: 'Göster' }).click();
  await expect(page.getByText('10000000146')).toBeVisible();
  const opened = await page.request.get(`${portal}/basvurular/${id}/kimlik`, { maxRedirects: 0, headers: { 'sec-fetch-site': 'same-origin' } });
  expect(opened.status()).toBe(302);
  expect(database(`SELECT string_agg(action || ':' || details, ' ' ORDER BY id) FROM log_entries WHERE collection = 'applications' AND record = '${id}'`)).toBe('identity-saved:tc-number identity-opened:tc-number identity-opened:identity-copy');
});

test('another country asks a city, and only what belongs there is sent', async ({ page }) => {
  await page.goto('/tr/uye-ol');
  await page.getByLabel('Ülke').click();
  await expect(page.getByRole('option')).toHaveText(['Belçika', 'Hollanda', 'Almanya', 'Lüksemburg', 'Fransa', 'Birleşik Krallık', 'Türkiye', 'Avusturya', 'İsviçre', 'Danimarka', 'Norveç', 'İsveç']);
  await pick(page, 'province', 'BE22');
  await pick(page, 'country', 'DE');
  await expect(field(page, 'province')).toHaveCount(0);
  await expect(page.getByRole('group', { name: 'Belçika haritası' })).toHaveCount(0);
  await fillIn(page, 'yurtdisi@example.com', { postalCode: 'yok', phone: '0170 0000000', 'tc-number': '', referenceContact1: '+32 470 11 11 11' });
  await addFiles(page);
  await page.getByRole('button', { name: 'Başvuruyu gönder' }).click();
  await expect(field(page, 'postalCode')).toBeFocused();
  await expect(page.getByText('Bu posta kodu seçtiğin ülkeye uymuyor.')).toBeVisible();
  await expect(page.getByText('İki numaradan birini yaz.')).toBeVisible();
  await field(page, 'postalCode').fill('50667');
  await field(page, 'city').fill('Köln');
  await field(page, 'tc-number').fill('10000000146');
  await page.getByRole('button', { name: 'Başvuruyu gönder' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Başvurunu aldık');
  expect(database("SELECT country, city, province IS NULL, phone FROM applications WHERE email = 'yurtdisi@example.com'")).toBe('DE|KÖLN|t|+491700000000');
});

test('someone under 18 is refused, also by the server, and so are programs', async ({ page }) => {
  await page.goto('/en/uye-ol');
  const born = `${new Date().getFullYear() - 10}-01-01`;
  await field(page, 'birthDate').fill(born);
  await expect(page.getByText('You can apply online from the age of 18')).toBeVisible();

  // What the form would never send: changed on the way to the server.
  const change = (from: string, to: string) => page.route('**/en/uye-ol', async (route) => {
    const body = route.request().postDataBuffer();
    if (!body) return route.continue();
    await route.continue({ postData: Buffer.from(body.toString('latin1').replace(from, to), 'latin1') });
  });
  await pick(page, 'province', 'BE10');
  await fillIn(page, 'genc@example.com');
  await addFiles(page);
  const send = page.getByRole('button', { name: 'Send application' });
  await change('1990-05-01', born);
  await send.click();
  await expect(field(page, 'birthDate')).toBeFocused();
  await expect(page.getByText('You can apply online from the age of 18')).toBeVisible();
  await page.unrouteAll();
  await change('image/jpeg\r\n\r\n', 'image/jpeg\r\n\r\nnot a photo ');
  await send.click();
  await expect(page.getByText('This photo could not be opened')).toBeVisible();
  await page.unrouteAll();
  expect(count('genc@example.com')).toBe('0');

  await field(page, 'website').evaluate((input: HTMLInputElement) => { input.value = 'https://example.com'; });
  await send.click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('We have your application');
  expect(count('genc@example.com')).toBe('0');
});

test('the same address cannot apply over and over', async ({ page }) => {
  const email = 'cok@example.com';
  database(`INSERT INTO applications (first_name, last_name, birth_date, gender, phone, email, country, address, language, occupation, bylaws_version, key) SELECT 'Çok', 'Deneme', '1990-01-01', 'male', '+32470000000', '${email}', 'BE', 'x', 'tr', 'x', 'x', 'spam-' || n FROM generate_series(1, 3) n`);
  await page.goto('/tr/uye-ol');
  await pick(page, 'province', 'BE10');
  await fillIn(page, email);
  await addFiles(page);
  await page.getByRole('button', { name: 'Başvuruyu gönder' }).click();
  await expect(page.getByText('Şu an çok fazla başvuru var')).toBeVisible();
  expect(count(email)).toBe('3');
  database(`DELETE FROM applications WHERE email = '${email}'`);
});

test('the board changes the questions and closes the form', async ({ page }) => {
  await signIn(page);
  const api = async (data?: object, locale = 'tr') => page.request.fetch(`${portal}/api/globals/application-form?locale=${locale}`, { method: data ? 'POST' : 'GET', headers: { origin: portal }, data });
  const { questions } = await (await api()).json();
  try {
    const [first, second] = questions;
    const choice = { label: 'Bizi nereden duydun?', kind: 'choice', required: true, visible: true, choices: [{ label: 'Arkadaş' }, { label: 'Instagram' }] };
    expect((await api({ questions: [choice, { ...second, visible: false }, first], warning: 'Kısa uyarı' })).status()).toBe(200);
    await page.goto('/tr/uye-ol');
    const part = page.locator('section', { hasText: 'Birkaç soru daha' });
    await expect(part.locator('label')).toHaveText(['Bizi nereden duydun?', 'Eğitim durumun (opsiyonel)']);
    await part.getByRole('combobox').click();
    await expect(part.getByRole('option')).toHaveText(['Arkadaş', 'Instagram']);
    await expect(page.getByRole('note')).toContainText('Kısa uyarı');
    await page.goto('/nl/uye-ol'); // not translated yet: better in Turkish than not at all
    await expect(page.getByLabel('Bizi nereden duydun?')).toBeVisible();

    expect((await api({ questions: [{ ...choice, choices: [] }] })).status()).toBe(400);
    expect((await api({ open: true, bylawsVersion: '' })).status()).toBe(400);
    expect((await api({ open: false })).status()).toBe(200);
    await page.goto('/tr/uye-ol');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Başvurular şu an kapalı');
  } finally {
    expect((await api({ open: true, questions, warning: '' })).status()).toBe(200);
  }
});

test('applications follow the levels', async ({ browser }) => {
  const id = database('SELECT min(id) FROM applications');
  const ask = (page: Page, path: string) => page.request.get(portal + path, { maxRedirects: 0, headers: { origin: portal, 'sec-fetch-site': 'same-origin' } }).then((answer) => answer.status());
  const all = async (page: Page) => Promise.all([`/basvurular/${id}`, `/basvurular/${id}/foto`, `/basvurular/${id}/kimlik`, '/api/applications', '/api/tasks'].map((path) => ask(page, path)));
  const editor = await (await browser.newContext()).newPage();
  await signIn(editor, seedEditor);
  expect(await all(editor)).toEqual([404, 404, 404, 403, 403]);
  const member = await (await browser.newContext()).newPage();
  await signIn(member, secondBoardUser);
  const isAdministrator = database(`SELECT role FROM board_users WHERE email = '${secondBoardUser.email}'`) === 'administrator';
  expect(await all(member)).toEqual([200, 302, isAdministrator ? 302 : 404, 200, 200]);
  const list = await (await member.request.get(`${portal}/api/applications`, { headers: { origin: portal } })).text();
  expect(list).not.toMatch(/"(key|source)":/);
  for (const method of ['POST', 'PATCH', 'DELETE']) expect((await member.request.fetch(`${portal}/api/applications${method === 'POST' ? '' : `/${id}`}`, { method, headers: { origin: portal }, data: {} })).status(), method).toBe(403);
});

test('the list works with the keyboard, and stays on a small screen', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 700 });
  await page.goto('/tr/uye-ol');
  const country = page.getByLabel('Ülke');
  const active = () => country.evaluate((button) => document.getElementById(button.getAttribute('aria-activedescendant') ?? '')?.textContent);
  await country.focus();
  await country.press('Enter');
  expect(await active()).toBe('Belçika');
  await country.press('ArrowDown');
  expect(await active()).toBe('Hollanda');
  await country.press('End');
  expect(await active()).toBe('İsveç');
  await country.press('Escape');
  await expect(page.getByRole('listbox')).toHaveCount(0);
  await expect(field(page, 'country')).toHaveValue('BE');
  await country.press('i'); // opens and goes to the first with this letter
  expect(await active()).toBe('İsviçre');
  const box = (await page.getByRole('listbox').boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(390);
  expect(box.y + box.height).toBeLessThanOrEqual(700);
  await country.press('Enter');
  await expect(field(page, 'country')).toHaveValue('CH');
  await expect(country).toBeFocused();
  // Without the province and the map, the other fields stay where they were.
  const places = () => page.evaluate(() => ['address', 'postalCode', 'city'].map((id) => document.getElementById(id)!.getBoundingClientRect().top + scrollY));
  const abroad = await places();
  await expect(field(page, 'province')).toHaveCount(0);
  await pick(page, 'country', 'BE');
  await expect(field(page, 'province')).toHaveCount(1);
  expect(await places()).toEqual(abroad);
  await country.click();
  await page.getByRole('heading', { level: 1 }).click();
  await expect(page.getByRole('listbox')).toHaveCount(0);
});

test('Turkish letters come from our own fonts', async ({ page }) => {
  await page.goto('/tr/uye-ol');
  const missing = await page.evaluate(async () => {
    await document.fonts.ready;
    const loaded = [...document.fonts].filter(({ status }) => status === 'loaded').map(({ family }) => family.replaceAll('"', ''));
    return ['--font-barlow-more', '--font-inter-more'].filter((name) => !loaded.some((family) => getComputedStyle(document.documentElement).getPropertyValue(name).includes(family)));
  });
  expect(missing).toEqual([]);
});
