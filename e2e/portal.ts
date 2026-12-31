import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { expect, type Locator, type Page } from '@playwright/test';
import { seedBoardUser } from '../src/seed/data';

export const portal = 'http://portal.localhost:3101';

const mails = () =>
  existsSync('.mail/test.jsonl')
    ? readFileSync('.mail/test.jsonl', 'utf8').trim().split('\n').map((line) => JSON.parse(line) as { to: string; subject: string; text: string })
    : [];

export const mailCount = () => mails().length;

export async function lastMail(to: string, after = 0) {
  await expect.poll(() => mails().slice(after).some((mail) => mail.to === to)).toBe(true);
  const { subject, text } = mails().slice(after).findLast((mail) => mail.to === to)!;
  return { subject, text, code: /\b\d{6}\b/.exec(text)?.[0] ?? '', link: /https?:\S+/.exec(text)?.[0] ?? '' };
}

export async function givePassword(page: Page, { email, password }: { email: string; password: string } = seedBoardUser) {
  const before = mailCount();
  await page.goto(`${portal}/giris`);
  await page.getByLabel('E-posta').fill(email);
  await page.getByLabel('Parola').fill(password);
  await page.getByRole('button', { name: 'Devam et' }).click();
  await expect(page).toHaveURL(`${portal}/giris/kod`);
  return (await lastMail(email, before)).code;
}

export async function giveCode(page: Page, code: string) {
  await page.getByLabel('Kod').fill(code);
  await page.getByRole('button', { name: 'Giriş yap' }).click();
}

/** Signs in and returns the session cookie. */
export async function signIn(page: Page, user: { email: string; password: string } = seedBoardUser) {
  await giveCode(page, await givePassword(page, user));
  await expect(page).toHaveURL(`${portal}/`);
  return (await sessionCookie(page))!.value;
}

export const sessionCookie = async (page: Page) => (await page.context().cookies(portal)).find(({ name }) => name === 'payload-token');

export const database = (query: string) =>
  execFileSync('docker', ['compose', 'exec', '-T', 'db', 'psql', '-U', 'fenerbahce', '-d', 'fenerbahce_test', '-tAc', query], { encoding: 'utf8' }).trim();

/** Chooses from one of our own lists, as someone with a mouse does. */
export async function pick(scope: Page | Locator, name: string, value: string) {
  const list = scope.locator(`span:has(> input[name="${name}"])`);
  await list.getByRole('combobox').click();
  await list.locator(`[role=option][data-value="${value}"]`).click();
  await expect(list.locator('input')).toHaveValue(value);
}

export async function invite(page: Page, { name, email, role }: { name: string; email: string; role: string }) {
  await page.goto(`${portal}/sistem/kullanicilar`);
  const form = page.locator('section', { hasText: 'Yeni kullanıcı davet et' });
  await form.getByLabel('Ad soyad').fill(name);
  await form.getByLabel('E-posta').fill(email);
  await pick(form, 'role', role);
  await form.getByRole('button', { name: 'Davet gönder' }).click();
  await expect(form.getByText(`${name} davet edildi.`)).toBeVisible();
  return (await lastMail(email)).link;
}

/** Picks something in one of the filter buttons above a list. */
export async function choose(page: Page, filter: string, option: string) {
  await page.getByRole('button', { name: new RegExp(`^${filter}(:|$)`) }).click();
  await page.getByRole('group', { name: filter, exact: true }).getByRole('link', { name: option, exact: true }).click();
  await expect(page.getByRole('button', { name: `${filter}: ${option}` })).toBeVisible();
}
