import { expect, test } from '@playwright/test';

const password = process.env.SITE_PASSWORD;
if (!process.env.ONLINE_URL || !password) throw new Error('ONLINE_URL and SITE_PASSWORD are needed.');

test('the site is closed without the password', async ({ request }) => {
  for (const path of ['/', '/tr', '/robots.txt']) {
    const response = await request.get(path, { maxRedirects: 0 });
    expect(response.status(), path).toBe(401);
    expect(response.headers()['x-robots-tag'], path).toContain('noindex');
  }
});

test('with the password every language opens', async ({ page }) => {
  await page.goto('/tr');
  await page.getByLabel('Parola').fill(password);
  await page.keyboard.press('Enter');
  await expect(page.locator('#content')).toBeVisible();
  for (const language of ['tr', 'nl', 'fr', 'en']) {
    expect((await page.goto(`/${language}`))!.status()).toBe(200);
    await expect(page.locator('html')).toHaveAttribute('lang', language);
    await expect(page.getByRole('heading', { level: 1 })).not.toBeEmpty();
  }
});

test('the coming soon page is still there', async ({ request }) => {
  const response = await request.get('https://fenerbahcebelgium.be/');
  expect(response.status()).toBe(200);
  expect(await response.text()).toMatch(/YAKINDA/);
});
