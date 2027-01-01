import { randomUUID } from 'node:crypto';
import { type Browser, expect, type Page } from '@playwright/test';
import { database, lastMail, mailCount, portal } from './portal';

export const site = 'http://localhost:3101';

/** A member with an open account, and an address nobody else uses. */
export function newMember(more = '') {
  const email = `uye-${randomUUID().slice(0, 8)}@example.com`;
  const id = database(`INSERT INTO members (first_name, last_name, fee_type, account_status, email, member_number, valid_until)
    VALUES ('Giriş', 'Denemesi', 'standard', 'active', '${email}', (SELECT max(member_number) + 1 FROM members), now() + interval '200 days') RETURNING id`).split('\n')[0];
  if (more) database(`UPDATE members SET ${more} WHERE id = ${id}`);
  return { id, email };
}
export const visitor = async (browser: Browser, options = {}) => (await browser.newContext(options)).newPage();
export async function ask(page: Page, email: string, language = 'tr') {
  const before = mailCount();
  await page.goto(`${site}/${language}/giris`);
  await page.locator('[name=email]').fill(email);
  await page.locator('[name=email]').press('Enter');
  await expect(page).toHaveURL(`${site}/${language}/giris/kod`);
  return before;
}
export async function enter(page: Page, email: string) {
  const before = await ask(page, email);
  await page.getByLabel('6 haneli kod').fill((await lastMail(email, before)).code);
  await expect(page).toHaveURL(`${site}/tr/uyem`);
}

/** An existing member without an account, as the import of the old list leaves them. */
export function oldMember(more = '') {
  const { id, email } = newMember();
  database(`UPDATE members SET account_status = 'none', email = NULL${more && `, ${more}`} WHERE id = ${id}`);
  return { id, email };
}

/** Makes the link in the portal and gives it back from the text for WhatsApp. */
export async function makeLink(board: Page, id: string) {
  await board.goto(`${portal}/uyeler/${id}`);
  await board.getByRole('button', { name: 'Hesap bağlantısı hazırla' }).click();
  const whatsapp = board.getByRole('link', { name: 'WhatsApp’ta aç' });
  await expect(whatsapp).toBeVisible();
  const text = new URL((await whatsapp.getAttribute('href'))!).searchParams.get('text')!;
  return { text, link: /http\S+/.exec(text)![0] };
}
export async function prove(page: Page, email: string) {
  const before = mailCount();
  await page.getByLabel('E-posta').fill(email);
  await page.getByRole('button', { name: 'Kod gönder' }).click();
  await expect(page.getByText(`${email} adresine bir kod gönderdik.`)).toBeVisible();
  await page.getByLabel('6 haneli kod').fill((await lastMail(email, before)).code);
}
