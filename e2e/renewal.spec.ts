import { expect, type Page, test } from '@playwright/test';
import { enter, newMember, site, visitor } from './member';
import { database, lastMail, mailCount, portal, signIn } from './portal';

const hourly = async (page: Page) => expect((await page.request.get(`${portal}/api/hourly`, { headers: { authorization: 'Bearer only-for-tests' } })).status()).toBe(204);
/** Moves the clock for one member: this many days until the last day. */
const daysLeft = (id: string, days: number) => database(`UPDATE members SET valid_until = ((now() AT TIME ZONE 'Europe/Brussels')::date + ${days} + time '12:00') AT TIME ZONE 'UTC' WHERE id = ${id}`);
const reminders = (id: string) => database(`SELECT coalesce(string_agg(split_part(cause, ':', 4) || ' ' || status, ', ' ORDER BY id), '') FROM sent_messages WHERE message = 'reminder' AND member_id = ${id}`);

async function pay(page: Page, id: string, amount: string) {
  await page.goto(`${portal}/uyeler/${id}`);
  await page.getByLabel('Tutar (€)').fill(amount);
  await page.getByRole('button', { name: 'Ödemeyi onayla' }).click();
  await expect(page.getByText(/^Ödeme (kaydedildi|onaylandı)/)).toBeVisible();
}

test('a reminder at 60 and at 30 days, each once, and none after paying', async ({ page }) => {
  const { id, email } = newMember("language = 'nl', country = 'NL'");
  const { id: paysEarly } = newMember();
  daysLeft(id, 61);
  daysLeft(paysEarly, 50);
  await hourly(page);
  expect(reminders(id)).toBe('');

  daysLeft(id, 60);
  const before = mailCount();
  await Promise.all([hourly(page), hourly(page)]);
  await hourly(page);
  expect(reminders(id)).toBe('first sent');
  const { subject, text, link } = await lastMail(email, before);
  expect(subject).toMatch(/^Je lidmaatschap eindigt op \d\d\.\d\d\.\d{4}$/);
  expect(text).toContain('stoppen je lidmaatschap en al je rechten als lid vanzelf');
  expect(text).toMatch(/Verlengen kost €\s80\./);

  // The link in the mail opens the page with the amount and the period that follows on.
  const guest = await page.context().newPage();
  await guest.goto(link);
  await expect(guest.getByText(/^€\s80$/)).toBeVisible();
  const day = (offset: string) => database(`SELECT to_char(valid_until + interval '${offset}', 'DD.MM.YYYY') FROM members WHERE id = ${id}`);
  await expect(guest.getByText(`Je nieuwe periode: ${day('1 day')} – `)).toBeVisible();

  await signIn(page);
  await pay(page, paysEarly, '80');
  expect(database(`SELECT status FROM sent_messages WHERE message = 'renewed' AND member_id = ${paysEarly}`)).toMatch(/^(waiting|sent)$/);
  // Same number of days later for both. Who paid has a year more.
  database(`UPDATE members SET valid_until = valid_until - interval '30 days' WHERE id IN (${id}, ${paysEarly})`);
  await hourly(page);
  expect(reminders(id)).toBe('first sent, second sent');
  expect(reminders(paysEarly)).toBe('first sent');
});

test('exempt and removed members get none', async ({ page }) => {
  const [child, removed] = [newMember("fee_type = 'child'"), newMember('deactivated_on = now()')];
  for (const { id } of [child, removed]) daysLeft(id, 10);
  await hourly(page);
  for (const { id } of [child, removed]) expect(reminders(id)).toBe('');
});

test('without email the text waits for WhatsApp, with the amount that is left, and goes when it no longer fits', async ({ page }) => {
  const { id } = newMember("email = NULL, account_status = 'none', phone = '0470 00 00 01', first_name = 'Postasız'");
  daysLeft(id, 40);
  await hourly(page);
  await signIn(page);
  await page.getByRole('link', { name: /mesaj WhatsApp ile gönderilmeyi bekliyor/ }).click();
  const row = page.getByRole('listitem').filter({ hasText: 'Postasız' });
  const text = async () => new URL((await row.getByRole('link', { name: 'WhatsApp’ta aç' }).getAttribute('href'))!).searchParams.get('text');
  expect(await text()).toContain('aidat: 80 €');
  expect(await text()).toContain(`${site}/tr/odeme/${id}-`);

  await pay(page, id, '30');
  expect(reminders(id)).toBe('');
  await hourly(page);
  await page.goto(`${portal}/mesajlar?durum=by-hand`);
  expect(await text()).toContain('aidat: 50 €');

  daysLeft(id, 20);
  await hourly(page);
  expect(reminders(id)).toBe('second by-hand');
  daysLeft(id, -1);
  await hourly(page);
  expect(reminders(id)).toBe('');
});

test('the member sees the last day, what stops then and how to pay; after that day it has ended by itself', async ({ browser }) => {
  const member = newMember();
  const page = await visitor(browser);
  await enter(page, member.email);
  await page.goto(`${site}/tr/uyem/uyelik`);
  await expect(page.getByRole('link', { name: 'Ödeme bilgilerini aç' })).toHaveCount(0);

  daysLeft(member.id, 60);
  await page.reload();
  await expect(page.getByText(/tarihinde bitiyor\. O güne kadar ödemezsen/)).toBeVisible();
  daysLeft(member.id, 0);
  await page.reload();
  await expect(page.getByText(/tarihinde bitiyor\. O güne kadar ödemezsen/)).toBeVisible();

  daysLeft(member.id, -1);
  await page.reload();
  await expect(page.getByText(/tarihinde sona erdi/)).toBeVisible();
  await page.getByRole('link', { name: 'Ödeme bilgilerini aç' }).click();
  await expect(page.getByText('Ödediğin günden başlayarak 12 ay için.')).toBeVisible();
  await page.goto(`${site}/tr/uyem/kart`);
  await expect(page.getByText('Sona erdi').first()).toBeVisible();
  await page.context().close();
});

test('the board changes the days, in the right order only', async ({ page }) => {
  await signIn(page);
  const save = async (data: object) => (await page.request.post(`${portal}/api/globals/renewal-rules`, { headers: { origin: portal }, data })).status();
  for (const wrong of [{ firstDays: 61 }, { firstDays: 20, secondDays: 20 }, { secondDays: 0 }, { secondDays: 2.5 }]) expect(await save(wrong), JSON.stringify(wrong)).toBe(400);
  const { id } = newMember();
  daysLeft(id, 50);
  try {
    expect(await save({ firstDays: 45, secondDays: 10 })).toBe(200);
    await hourly(page);
    expect(reminders(id)).toBe('');
    daysLeft(id, 45);
    await hourly(page);
    expect(reminders(id)).toBe('first sent');
  } finally {
    expect(await save({ firstDays: 60, secondDays: 30 })).toBe(200);
  }
});
