import { expect, test } from '@playwright/test';
import { seedBoardUser } from '../src/seed/data';

const portal = 'http://bestuur.localhost:3101';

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

  await page.goto(portal);
  await expect(page).toHaveURL(`${portal}/cms/login`);
  expect(problems).toEqual([]);

  await page.locator('#field-email').fill(seedBoardUser.email);
  await page.locator('#field-password').fill('wrong');
  await page.getByRole('button', { name: 'Giriş', exact: true }).click();
  await expect(page.locator('.toast-error, [data-type="error"]').first()).toBeVisible();
  await expect(page).toHaveURL(/login/);

  await page.locator('#field-password').fill(seedBoardUser.password);
  await page.getByRole('button', { name: 'Giriş', exact: true }).click();
  await expect(page).toHaveURL(`${portal}/cms`);

  await page.goto(`${portal}/cms/collections/members`);
  for (const status of ['Aktif', 'Ödeme bekliyor', 'Süresi doldu', 'Üyelikten çıkarıldı']) {
    await expect(page.locator('.cell-status', { hasText: status }).first()).toBeVisible();
  }

  // The portal session is worth nothing on the site.
  const cookies = await page.context().cookies('http://localhost:3101');
  expect(cookies).toEqual([]);
});
