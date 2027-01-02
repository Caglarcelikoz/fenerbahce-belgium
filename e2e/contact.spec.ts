import { expect, type Page, test } from '@playwright/test';
import { ask, enter, makeLink, newMember, oldMember, prove, site, visitor } from './member';
import { database, portal, signIn } from './portal';

/** Answers for Google and YouTube, and remembers what was asked. */
async function outside(page: Page) {
  const asked: string[] = [];
  await page.context().route(/google|youtube|gstatic/, (route) => {
    asked.push(route.request().url());
    return route.fulfill({ contentType: 'text/html', body: 'outside' });
  });
  return asked;
}
const inBrowser = async (page: Page) => [
  ...(await page.context().cookies(site)).map(({ name }) => name),
  ...(await page.evaluate(async () => [...Object.keys(localStorage), ...Object.keys(sessionStorage), ...(await caches.keys())])),
];
const frame = (page: Page) => page.locator('iframe');

test.afterAll(() => void database(`UPDATE members SET account_status = 'active', country = NULL, province = NULL WHERE first_name = 'Giriş'`));

test('the map asks nothing from Google before a press, and asks again next time', async ({ page }) => {
  const asked = await outside(page);
  await page.goto('/tr/iletisim');
  const main = page.getByRole('main');
  await expect(main.getByText('Örnek Sokak 1, 1000 Brüksel')).toBeVisible();
  await expect(main.getByRole('link', { name: 'info@example.com' })).toHaveAttribute('href', 'mailto:info@example.com');
  await expect(main.getByRole('link', { name: 'Instagram' })).toBeVisible();
  const route = main.getByRole('link', { name: 'Yol tarifi al' });
  await expect(route).toHaveAttribute('href', `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent('Örnek Sokak 1, 1000 Brüksel')}`);
  await expect(route).toHaveAttribute('target', '_blank');
  await expect(page.locator('footer')).toContainText('Belçika Fenerbahçeliler Derneği VZW');
  await expect(page.locator('footer')).toContainText('Örnek Sokak 1, 1000 Brüksel · BE 0000.000.000 · RPR Brussel');
  await page.waitForLoadState('networkidle');
  expect(asked).toEqual([]);

  await page.getByRole('button', { name: 'Haritayı aç' }).click();
  await expect(frame(page)).toBeFocused();
  await expect.poll(() => asked.length).toBe(1);
  const map = new URL(asked[0]);
  expect([map.origin + map.pathname, map.searchParams.get('q'), map.searchParams.get('language')]).toEqual(['https://www.google.com/maps/embed/v1/place', 'Örnek Sokak 1, 1000 Brüksel', 'tr']);
  await expect(page.frameLocator('iframe').getByText('outside')).toBeVisible(); // the security policy lets it in
  expect(await inBrowser(page)).toEqual([]);
  await page.reload();
  await expect(page.getByRole('button', { name: 'Haritayı aç' })).toBeVisible();
});

test('a remembered choice opens the map by itself until it is withdrawn', async ({ page }) => {
  const asked = await outside(page);
  await page.goto('/nl/iletisim');
  await page.getByLabel('Onthoud dit in deze browser').check();
  await page.getByRole('button', { name: 'Kaart openen' }).click();
  await page.reload();
  await expect(frame(page)).toBeVisible();
  expect(await inBrowser(page)).toEqual(['izin']);

  await page.goto('/nl/cerezler');
  await expect(page.getByText('YouTube: wordt eerst gevraagd')).toBeVisible();
  await expect(page.getByText('Google Maps: toegestaan')).toBeVisible();
  await page.getByRole('button', { name: 'Toestemming intrekken' }).click();
  await expect(page.getByText('Google Maps: wordt eerst gevraagd')).toBeFocused();
  expect(await inBrowser(page)).toEqual([]);
  const before = asked.length;
  await page.goto('/nl/iletisim');
  await expect(page.getByRole('button', { name: 'Kaart openen' })).toBeVisible();
  expect(asked).toHaveLength(before);

  // Six months later the question comes back.
  await page.evaluate(() => localStorage.setItem('izin', JSON.stringify({ maps: Date.now() - 1 })));
  await page.reload();
  await expect(page.getByRole('button', { name: 'Kaart openen' })).toBeVisible();
});

test('a visitor who chooses nothing keeps nothing in the browser', async ({ page }) => {
  const asked = await outside(page);
  await Promise.all(['', '/haberler', '/maclar', '/avantajlar', '/iletisim', '/cerezler', '/uye-ol', '/giris'].map(async (path) => (await page.context().newPage()).goto(`/tr${path}`, { waitUntil: 'networkidle' })));
  await page.goto('/tr', { waitUntil: 'networkidle' });
  expect(await inBrowser(page)).toEqual([]);
  expect(asked).toEqual([]);
});

test('the cookie page names everything the site keeps', async ({ page, browser }) => {
  const seen = new Set<string>();
  const look = async (where: Page) => { for (const name of await inBrowser(where)) seen.add(name); };
  await outside(page);
  await page.goto('/tr/iletisim');
  await page.getByLabel('Bu tarayıcıda hatırla').check();
  await page.getByRole('button', { name: 'Haritayı aç' }).click();
  await page.goto('/tr/uye-ol');
  await page.locator('[name=firstName]').fill('Deniz');
  await expect.poll(() => inBrowser(page)).toContain('uye-ol');
  await look(page);
  const { email } = newMember();
  await ask(page, email);
  await look(page);
  await enter(page, email);
  await page.goto('/tr/uyem/kart');
  await expect.poll(() => inBrowser(page)).toContain('card');
  await look(page);

  const [board, other] = [await visitor(browser), await visitor(browser)];
  const old = oldMember();
  await signIn(board);
  await other.goto((await makeLink(board, old.id)).link);
  await prove(other, old.email);
  await expect(other.getByText('Adım 3 / 3')).toBeVisible();
  await look(other);

  for (const [language, minutes] of [['tr', '15 dakika'], ['nl', '15 minuten'], ['fr', '15 minutes'], ['en', '15 minutes']]) {
    await page.goto(`/${language}/cerezler`);
    expect((await page.getByRole('rowheader').allTextContents()).sort()).toEqual([...seen].sort());
    await expect(page.getByRole('row', { name: 'giris' })).toContainText(minutes);
  }
});

test('the board changes the address, and can keep visitors away from it', async ({ page, browser }) => {
  const reader = await visitor(browser);
  const save = async (data: object) => expect((await page.request.post(`${portal}/api/globals/site-settings?locale=tr`, { headers: { origin: portal }, data })).ok()).toBe(true);
  await signIn(page);
  try {
    await save({ address: 'Başka Sokak 2, 9000 Gent' });
    await reader.goto(`${site}/tr/iletisim`);
    await expect(reader.getByRole('link', { name: 'Yol tarifi al' })).toHaveAttribute('href', /Ba%C5%9Fka%20Sokak%202%2C%209000%20Gent$/);
    await save({ visitors: false });
    await reader.reload();
    await expect(reader.getByRole('main').getByText('Başka Sokak 2, 9000 Gent')).toBeVisible(); // the law asks for it
    await expect(reader.getByRole('link', { name: 'Yol tarifi al' })).toHaveCount(0);
    await expect(reader.getByRole('button', { name: 'Haritayı aç' })).toHaveCount(0);
  } finally {
    await save({ address: 'Örnek Sokak 1, 1000 Brüksel', visitors: true });
  }
});
