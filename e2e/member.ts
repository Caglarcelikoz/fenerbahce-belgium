import { randomUUID } from 'node:crypto';
import { type Browser, expect, type Page } from '@playwright/test';
import { database, lastMail, mailCount } from './portal';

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
