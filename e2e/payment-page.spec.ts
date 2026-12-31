import { type Browser, expect, type Page, test } from '@playwright/test';
import jsQR from 'jsqr';
import { secondBoardUser, seedBoardUser } from '../src/seed/data';
import { AREA_NAMES } from '../src/shared/roles/roles';
import { database, lastMail, mailCount, portal, signIn } from './portal';

const IBAN = 'BE68539007547034'; // the example from the documents of Belgian banks
const idOf = (firstName: string) => database(`SELECT id FROM members WHERE first_name = '${firstName}'`);
const api = (page: Page, path: string, method: string, data: object) => page.request.fetch(`${portal}/api${path}`, { method, headers: { origin: portal }, data });

async function newMember(page: Page, firstName: string, more: object = {}) {
  const { doc } = await (await api(page, '/members', 'POST', { firstName, lastName: 'Sayfa Denemesi', feeType: 'standard', ...more })).json();
  return String(doc.id);
}
async function linkOf(page: Page, id: string) {
  await page.goto(`${portal}/uyeler/${id}`);
  return (await page.getByRole('link', { name: 'Üyenin ödeme sayfası' }).getAttribute('href'))!;
}
/** Someone who only has the link. */
const visitor = async (browser: Browser) => (await browser.newContext({ permissions: ['clipboard-read', 'clipboard-write'] })).newPage();
async function pay(page: Page, id: string, amount: string) {
  await page.goto(`${portal}/uyeler/${id}`);
  await page.getByLabel('Tutar (€)').fill(amount);
  await page.getByRole('button', { name: 'Ödemeyi onayla' }).click();
  await expect(page.getByText(/^Ödeme (kaydedildi|onaylandı)/)).toBeVisible();
}
/** What a banking app sees: the picture as the browser draws it, read by another program. */
async function scan(page: Page) {
  const { pixels, size } = await page.getByRole('img', { name: /QR/ }).evaluate(async (svg) => {
    const copy = svg.cloneNode(true) as SVGElement;
    copy.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    copy.setAttribute('width', '400');
    copy.setAttribute('height', '400');
    const image = new Image();
    image.src = `data:image/svg+xml,${encodeURIComponent(copy.outerHTML)}`;
    await image.decode();
    const context = Object.assign(document.createElement('canvas'), { width: 400, height: 400 }).getContext('2d')!;
    context.fillStyle = '#fff';
    context.fillRect(0, 0, 400, 400);
    context.drawImage(image, 0, 0, 400, 400);
    return { pixels: [...context.getImageData(0, 0, 400, 400).data], size: 400 };
  });
  return Buffer.from(jsQR(Uint8ClampedArray.from(pixels), size, size)!.binaryData).toString('utf8').split('\n');
}

test('from the link to a paid membership', async ({ page, browser }) => {
  await signIn(page);
  const id = await newMember(page, 'Gizliad', { language: 'nl' });
  const link = await linkOf(page, id);
  expect(link).toContain('http://localhost:3101/nl/odeme/');
  const reference = (await page.getByText(/^\+\+\+1/).textContent())!;

  const guest = await visitor(browser);
  const answer = (await guest.goto(link))!;
  expect(answer.headers()['cache-control']).toContain('no-store');
  await expect(guest.locator('meta[name=robots]')).toHaveAttribute('content', 'noindex, nofollow');
  await expect(guest.locator('meta[name=referrer]')).toHaveAttribute('content', 'no-referrer');
  await expect(guest.getByRole('note')).toContainText('beginnen pas nadat je betaling bevestigd is');
  await expect(guest.getByText('Wil je cash betalen?')).toBeVisible();
  expect(await answer.text()).not.toMatch(/Gizliad|Sayfa Denemesi/); // no name, nowhere in the page

  expect(await scan(guest)).toEqual(['BCD', '002', '1', 'SCT', '', 'BELCIKA FENERBAHCELILER DERNEGI ASBL', IBAN, 'EUR80.00', '', reference]);
  for (const [what, text] of [['Bedrag', '80'], ['IBAN', IBAN], ['Gestructureerde mededeling', reference]]) {
    await guest.getByRole('button', { name: `Kopieer: ${what}` }).click();
    await expect(guest.getByRole('button', { name: `Kopieer: ${what}` })).toHaveText('Gekopieerd');
    expect(await guest.evaluate(() => navigator.clipboard.readText())).toBe(text);
  }
  await guest.getByRole('link', { name: 'Français' }).click();
  await expect(guest.getByRole('heading', { level: 1 })).toHaveText('Payer la cotisation');

  // The treasurer finds the member with what the bank statement says.
  await page.goto(`${portal}/uyeler`);
  await page.getByRole('searchbox').fill(reference.replace(/\D/g, ''));
  await page.getByRole('searchbox').press('Enter');
  await expect(page.getByText('1 üye bulundu.')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Gizliad Sayfa Denemesi' })).toBeVisible();

  await pay(page, id, '30,50');
  await guest.goto(link);
  await expect(guest.getByText('We ontvingen al € 30,50.')).toBeVisible();
  const [amount, sameReference] = (await scan(guest)).filter((_, i) => i === 7 || i === 9);
  expect([amount, sameReference]).toEqual(['EUR49.50', reference]);

  await pay(page, id, '49,50');
  await guest.reload();
  await expect(guest.getByRole('heading', { level: 1 })).toHaveText('Je lidgeld is betaald');
  await expect(guest.getByRole('img', { name: /QR/ })).toHaveCount(0);

  // The next period has its own reference, and the warning gives the last day.
  database(`UPDATE members SET valid_until = now() + interval '10 days' WHERE id = ${id}`);
  await guest.reload();
  await expect(guest.getByRole('note')).toContainText('dan stoppen je lidmaatschap en al je rechten als lid vanzelf');
  expect((await scan(guest))[9]).not.toBe(reference);
  await guest.context().close();
});

test('nobody opens the page of another, and not everyone has to pay', async ({ page, browser }) => {
  await signIn(page);
  const tolga = idOf('Tolga');
  const link = await linkOf(page, await newMember(page, 'Bağlantı'));
  const guest = await visitor(browser);
  for (const wrong of [link.replace(/odeme\/\d+-/, `odeme/${tolga}-`), link.slice(0, -1), link.replace(/-.*$/, ''), `${link}/x`, link.replace(/odeme\/.*$/, 'odeme/%2525')]) expect((await guest.goto(wrong))!.status(), wrong).toBe(404);

  const child = await newMember(page, 'Muaf');
  const childLink = await linkOf(page, child);
  database(`UPDATE members SET fee_type = 'child' WHERE id = ${child}`);
  await guest.goto(childLink);
  await expect(guest.getByText('Çocuk üyeler aidat ödemez.')).toBeVisible();
  database(`UPDATE members SET fee_type = 'standard', valid_until = now() - interval '3 days' WHERE id = ${child}`);
  await guest.reload();
  await expect(guest.getByRole('note')).toContainText('derneğin hiçbir hizmetinden yararlanamazsın. Üye numaran değişmez.');
  database(`UPDATE members SET deactivated_on = now() WHERE id = ${child}`);
  expect((await guest.reload())!.status()).toBe(404);
  await guest.context().close();
});

test('only an administrator changes the account, and all of them hear about it', async ({ page, browser }) => {
  await signIn(page);
  const link = await linkOf(page, await newMember(page, 'Hesap'));
  const other = await visitor(browser);
  database(`DELETE FROM role_levels; INSERT INTO role_levels (levels) VALUES ('${JSON.stringify({ 'board-member': Object.fromEntries(AREA_NAMES.map((area) => [area, area === 'system' ? 'view' : 'edit'])) })}')`);
  try {
    await signIn(other, secondBoardUser);
    expect((await api(other, '/globals/payment-details', 'POST', { iban: 'NL91ABNA0417164300' })).status()).toBe(403);
  } finally {
    database('DELETE FROM role_levels');
  }

  await page.goto(`${portal}/cms/globals/payment-details`);
  await page.getByLabel('IBAN').fill('BE68 5390 0754 7035');
  await page.getByRole('button', { name: 'Kaydet' }).click();
  await expect(page.getByText('Bu IBAN doğru değil.').first()).toBeVisible();
  await page.getByLabel('Hesap sahibinin tam adı').fill('Derneği');
  await page.getByRole('button', { name: 'Kaydet' }).click();
  await expect(page.getByText(/^Türkçe harf kullanma/).first()).toBeVisible();
  await page.getByLabel('Hesap sahibinin tam adı').fill('BELCIKA FENERBAHCELILER DERNEGI ASBL');
  const before = mailCount();
  await page.getByLabel('IBAN').fill('nl91 abna 0417 1643 00');
  await page.getByRole('button', { name: 'Kaydet' }).click();
  await expect.poll(() => database('SELECT iban FROM payment_details')).toBe('NL91ABNA0417164300');
  const mail = await lastMail(seedBoardUser.email, before);
  expect(mail.subject).toBe('Banka hesabı değiştirildi');
  expect(mail.text).toContain('NL91 ABNA 0417 1643 00');
  expect(mail.text).toContain(seedBoardUser.name);
  expect(database("SELECT count(*) FROM sent_messages WHERE message = 'accountChanged'")).toBe(database("SELECT count(*) FROM board_users WHERE role = 'administrator' AND blocked_at IS NULL"));
  expect(database("SELECT details FROM log_entries WHERE collection = 'payment-details' ORDER BY id DESC LIMIT 1")).toBe('iban');
  await other.goto(link);
  await expect(other.getByText('NL91 ABNA 0417 1643 00')).toBeVisible();

  // Before the board fills it in, the page says so instead of showing half a payment.
  database('DELETE FROM payment_details');
  await other.reload();
  await expect(other.getByText('Ödeme bilgileri henüz hazır değil.')).toBeVisible();
  await page.goto(`${portal}/aidat`);
  await expect(page.getByText('Banka hesabı henüz girilmemiş.')).toBeVisible();
  database(`INSERT INTO payment_details (account_name, iban, created_at, updated_at) VALUES ('BELCIKA FENERBAHCELILER DERNEGI ASBL', '${IBAN}', now(), now())`);
  await other.context().close();
});
