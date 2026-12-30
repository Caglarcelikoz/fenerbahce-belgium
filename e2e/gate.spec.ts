import { type ChildProcess, spawn } from 'node:child_process';
import { expect, test } from '@playwright/test';

// The same build, started once more the way it runs online: with the shared password, and without one.
const PASSWORD = 'only-for-tests-1907';
const ports = { closed: 3103, locked: 3104 };
const servers: ChildProcess[] = [];

test.beforeAll(async () => {
  for (const [state, port] of Object.entries(ports)) {
    servers.push(spawn('node_modules/.bin/next', ['start', '--port', String(port)], {
      stdio: 'ignore',
      env: {
        ...process.env,
        VERCEL: '1',
        SITE_URL: `http://localhost:${port}`,
        PORTAL_URL: `http://bestuur.localhost:${port}`,
        DATABASE_URL: 'postgres://fenerbahce:local@127.0.0.1:5434/fenerbahce_test',
        PAYLOAD_SECRET: 'only-for-tests',
        ...(state === 'closed' && { SITE_PASSWORD: PASSWORD }),
      },
    }));
    await expect.poll(() => fetch(`http://localhost:${port}/`).then(({ status }) => status, () => 0), { timeout: 20_000 }).toBeGreaterThan(0);
  }
});
test.afterAll(() => servers.forEach((server) => server.kill()));

test('without the password nothing of the site or portal is shown', async ({ request }) => {
  for (const [state, port] of Object.entries(ports)) {
    for (const host of [`localhost:${port}`, `bestuur.localhost:${port}`]) {
      for (const path of ['/', '/tr', '/nl/yok', '/robots.txt', '/logo.svg', '/giris', '/cms', '/api/members', '/onizleme', '/_next/image?url=%2F_next%2Fstatic%2Fmedia%2Fx.svg&w=64&q=75']) {
        for (const method of ['GET', 'POST']) {
          const response = await request.fetch(`http://${host}${path}`, { method, maxRedirects: 0, headers: { cookie: 'onizleme=wrong' } });
          const what = `${state} ${method} ${host}${path}`;
          expect(response.status(), what).toBe(state === 'closed' ? 401 : 503);
          expect(response.headers()['x-robots-tag'], what).toContain('noindex');
          expect(await response.text(), what).not.toMatch(/Fenerbahçe|haberler/);
        }
      }
    }
  }
});

test('the shared password opens the page someone wanted', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`http://localhost:${ports.closed}/nl?a=1`);
  await page.getByLabel('Parola').fill('wrong');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('alert')).toHaveText('Parola hatalı. Tekrar dene.');
  await page.getByLabel('Parola').fill(PASSWORD);
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(`http://localhost:${ports.closed}/nl?a=1`);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  const again = (await page.goto(`http://localhost:${ports.closed}/tr`))!;
  expect(again.status()).toBe(200);
  expect(again.headers()['x-robots-tag']).toContain('noindex');
  const [cookie] = await page.context().cookies();
  expect(cookie).toMatchObject({ name: 'onizleme', httpOnly: true, sameSite: 'Lax' });
  expect(cookie.value).not.toContain(PASSWORD);

  // The portal has its own address, so it asks once more.
  await page.goto(`http://bestuur.localhost:${ports.closed}/giris`);
  await page.getByLabel('Parola').fill(PASSWORD);
  await page.getByRole('button', { name: 'Devam et' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Yönetim girişi');
});
