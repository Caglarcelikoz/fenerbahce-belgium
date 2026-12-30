import { expect, test } from '@playwright/test';
import { secondBoardUser } from '../src/seed/data';
import { lastMail, portal } from './portal';

test('a visitor sees the home page, and "not found" for a wrong address', async ({ page }) => {
  let script = 0;
  page.on('response', async (response) => {
    if (response.request().resourceType() === 'script') script += (await response.request().sizes()).responseBodySize;
  });
  await page.goto('/', { waitUntil: 'networkidle' });
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('YAKINDA BURADAYIZ');
  expect(await page.context().cookies()).toEqual([]);
  expect(script, 'script on the home page, in bytes').toBeLessThan(200_000);

  expect((await page.goto('/boyle-bir-sayfa-yok'))!.status()).toBe(404);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('SAYFA BULUNAMADI');
});

test('a board user signs in on the portal and sees members in every status', async ({ page }) => {
  const problems: string[] = [];
  page.on('console', (message) => message.type() === 'error' && problems.push(message.text()));

  await page.goto(`${portal}/cms/collections/members`);
  await expect(page).toHaveURL(/\/giris\?devam=/);
  await page.getByLabel('E-posta').fill(secondBoardUser.email);
  await page.getByLabel('Parola').fill('wrong');
  await page.keyboard.press('Enter');
  await expect(page.getByText('E-posta veya parola hatalı')).toBeVisible();
  await expect(page.getByLabel('E-posta')).toHaveValue(secondBoardUser.email);

  await page.getByLabel('Parola').fill(secondBoardUser.password);
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Kodu yaz');
  await page.getByLabel('Kod').fill((await lastMail(secondBoardUser.email)).code);
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(`${portal}/cms/collections/members`); // where they wanted to go
  expect(problems).toEqual([]);

  for (const status of ['Aktif', 'Ödeme bekliyor', 'Süresi doldu', 'Üyelikten çıkarıldı']) {
    await expect(page.locator('.cell-status', { hasText: status }).first()).toBeVisible();
  }

  // The portal session is worth nothing on the site.
  const cookies = await page.context().cookies('http://localhost:3101');
  expect(cookies).toEqual([]);
});
