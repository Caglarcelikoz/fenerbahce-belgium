import { expect, test } from '@playwright/test';
import { secondBoardUser } from '../src/seed/data';
import { lastMail, portal } from './portal';

test('the home page fits, stays light and sets no cookies', async ({ page }) => {
  const weight = { script: 0, all: 0 };
  page.on('response', async (response) => {
    const { responseBodySize } = await response.request().sizes().catch(() => ({ responseBodySize: 0 }));
    weight.all += responseBodySize;
    if (response.request().resourceType() === 'script') weight.script += responseBodySize;
  });
  await page.goto('/tr', { waitUntil: 'networkidle' });
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Belçika’daki Fenerbahçeliler bir arada');
  expect(await page.context().cookies()).toEqual([]);
  console.log('home page, in bytes', weight);
  expect(weight.script, 'script on the home page, in bytes').toBeLessThan(200_000);
  expect(weight.all, 'everything on the home page, in bytes').toBeLessThan(400_000);

  for (const path of ['/tr', '/nl', '/fr', '/en', '/fr/boyle-bir-sayfa-yok']) {
    const response = (await page.goto(path))!;
    expect(response.status()).toBe(path.includes('sayfa') ? 404 : 200);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${path} is wider than the screen`).toBeLessThanOrEqual(0);
  }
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
  await expect(page).toHaveURL(/\/cms\/collections\/members(\?|$)/); // where they wanted to go
  expect(problems).toEqual([]);

  await page.goto(`${portal}/cms/collections/members?limit=100`); // other tests add members as well
  for (const status of ['Aktif', 'Ödeme bekliyor', 'Süresi doldu', 'Üyelikten çıkarıldı']) {
    await expect(page.locator('.cell-status', { hasText: status }).first()).toBeVisible();
  }

  // The portal session is worth nothing on the site.
  const cookies = await page.context().cookies('http://localhost:3101');
  expect(cookies).toEqual([]);
});
