import { expect, type Page, test } from '@playwright/test';
import { seedEditor } from '../src/seed/data';
import { AREA_NAMES, type Area, type Level } from '../src/shared/roles/roles';
import { database, portal, signIn } from './portal';

const api = (page: Page, path: string, method = 'GET', data?: object) => page.request.fetch(`${portal}/api/globals/${path}`, { method, headers: { origin: portal }, data });

async function save(page: Page, path: string, data: object) {
  const response = await api(page, path, 'POST', data);
  expect(response.status(), await response.text()).toBe(200);
}

const phone = { viewport: { width: 390, height: 844 } };

test('a visitor starts in the language of the browser', async ({ browser }) => {
  for (const [locale, start] of [['nl-BE', '/nl'], ['fr-BE', '/fr'], ['en-GB', '/en'], ['tr-TR', '/tr'], ['de-DE', '/tr']]) {
    const context = await browser.newContext({ locale });
    const page = await context.newPage();
    await page.goto('/');
    await expect(page).toHaveURL(start);
    await page.goto('/haberler?x=1');
    await expect(page).toHaveURL(`${start}/haberler?x=1`);
    await context.close();
  }
});

test('the switcher keeps the visitor on the same page, with keyboard only', async ({ page }) => {
  await page.goto('/tr/boyle-bir-sayfa-yok');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Sayfa bulunamadı');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'İçeriğe geç' })).toBeFocused();
  await page.getByRole('link', { name: 'Nederlands' }).focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL('/nl/boyle-bir-sayfa-yok');
  await expect(page.locator('html')).toHaveAttribute('lang', 'nl');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Pagina niet gevonden');
  await expect(page).toHaveTitle('Pagina niet gevonden | Fenerbahçe België');
  await expect(page.getByRole('link', { name: 'Nederlands' })).toHaveAttribute('aria-current', 'true');
});

test('the menu on a phone opens, closes with Escape and works without script', async ({ browser }) => {
  for (const javaScriptEnabled of [true, false]) {
    const context = await browser.newContext({ ...phone, javaScriptEnabled });
    const page = await context.newPage();
    await page.goto('/nl');
    const news = page.locator('details').getByRole('link', { name: 'Nieuws' });
    await expect(news).toBeHidden();
    await page.locator('summary').click();
    await expect(news).toBeVisible();
    if (javaScriptEnabled) {
      await page.keyboard.press('Escape');
      await expect(news).toBeHidden();
      await expect(page.locator('summary')).toBeFocused();
      await page.keyboard.press('Enter');
    }
    await news.click();
    await expect(page).toHaveURL('/nl/haberler');
    await expect(news).toBeHidden();
    await context.close();
  }
});

test('a missing translation shows the Turkish text with a notice, also to search engines', async ({ page }) => {
  const links = async () => ({
    canonical: await page.locator('link[rel=canonical]').getAttribute('href'),
    languages: await page.locator('link[rel=alternate][hreflang]').evaluateAll((all) => all.map((link) => link.getAttribute('hreflang'))),
  });
  await page.goto('/nl');
  expect(await links()).toEqual({ canonical: 'http://localhost:3101/nl', languages: ['tr', 'nl', 'fr', 'en', 'x-default'] });

  await signIn(page);
  const { text } = await (await api(page, 'home?locale=nl')).json();
  await save(page, 'home?locale=nl', { text: '' });
  await page.goto('/nl');
  await expect(page.getByText('Deze pagina is nog niet vertaald. Je leest de Turkse tekst.')).toBeVisible();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Belçika’daki Fenerbahçeliler bir arada');
  await expect(page.locator('main [lang=tr]')).toHaveCount(1);
  expect(await links()).toEqual({ canonical: 'http://localhost:3101/tr', languages: [] });
  await page.goto('/fr');
  expect((await links()).languages).toEqual(['tr', 'fr', 'en', 'x-default']);

  await save(page, 'home?locale=nl', { text });
  await page.goto('/nl');
  await expect(page.getByText('Deze pagina is nog niet vertaald')).toHaveCount(0);
  await expect(page.getByText(text)).toBeVisible();

  // Turkish itself cannot be left empty.
  expect((await api(page, 'home?locale=tr', 'POST', { text: '' })).status()).toBe(400);
});

test('the board changes menu, texts and announcement in the CMS, and the site follows at once', async ({ page }) => {
  await signIn(page);
  const menus = await (await api(page, 'menus?locale=nl')).json();
  const [first, second, ...rest] = menus.header;
  await save(page, 'menus?locale=nl', { header: [second, { ...first, label: 'Over ons' }, ...rest.map((row: object, i: number) => ({ ...row, visible: i > 0 }))] });
  await save(page, 'site-texts?locale=nl', { join: 'Doe mee' });
  await page.goto('/nl');
  await expect(page.locator('header nav').first().getByRole('link')).toHaveText(['Nieuws', 'Over ons', 'Activiteiten', 'Galerij', 'Voordelen']);
  await expect(page.locator('header a[href$="/uye-ol"]')).toHaveText('Doe mee');
  await page.goto('/tr');
  await expect(page.locator('header nav').first().getByRole('link').first()).toHaveText('Haberler'); // the other languages keep their own words
  await expect(page.locator('header a[href$="/uye-ol"]')).toHaveText('Üye ol');

  // An emptied text gives the first one back.
  await save(page, 'site-texts?locale=nl', { join: '' });
  await save(page, 'menus?locale=nl', { header: menus.header });
  await page.goto('/nl');
  await expect(page.locator('header a[href$="/uye-ol"]')).toHaveText('Word lid');

  // The announcement, on the screen itself.
  await page.goto(`${portal}/cms/globals/site-settings?locale=tr`);
  await page.getByRole('button', { name: 'Duyuru çubuğu' }).click();
  await page.getByLabel('Sitede görünsün').check();
  await page.getByRole('button', { name: 'Kaydet' }).click();
  await expect(page.getByText('Başarıyla güncellendi.')).toBeVisible();
  await page.goto('/en');
  const bar = page.getByText('Örnek duyuru: üye kartları lokalde dağıtılıyor');
  await expect(bar).toHaveAttribute('lang', 'tr');
  await expect(bar).toHaveAttribute('href', '/en/etkinlikler');
  await save(page, 'site-settings?locale=tr', { bar: { visible: false } });
  await page.goto('/en');
  await expect(bar).toHaveCount(0);

  await page.goto(`${portal}/sistem/kayitlar`);
  await expect(page.locator('main li', { hasText: 'Dernek ve görünüm' }).first()).toContainText('Duyuru çubuğu');
  await expect(page.locator('main li', { hasText: 'Menüler' }).first()).toContainText('Üst menü');
});

test('a pair of colours that is hard to read gives a warning, and a wrong link or colour is refused', async ({ page }) => {
  await signIn(page);
  await page.goto(`${portal}/cms/globals/site-settings?locale=tr`);
  await page.getByRole('button', { name: 'Renkler' }).click();
  await expect(page.getByText('İyi okunuyor.')).toHaveCount(2);
  await page.locator('#field-navy').fill('#EEDD88');
  await expect(page.getByText('Uyarı: bu iki renk birbirine çok yakın')).toHaveCount(2);
  await page.locator('#field-navy').fill('#0B1E4B');
  await expect(page.getByText('Uyarı:')).toHaveCount(0);
  await page.getByRole('button', { name: 'Kaydet' }).click();
  await expect(page.getByText('Başarıyla güncellendi.')).toBeVisible();
  await page.goto('/tr');
  await expect(page.locator('header')).toHaveCSS('background-color', 'rgb(11, 30, 75)');
  await save(page, 'site-settings?locale=tr', { navy: '#07132F' });

  for (const wrong of [{ navy: 'red' }, { navy: '#FFF;}' }, { bar: { link: 'javascript:alert(1)' } }, { socials: [{ label: 'x', url: 'http://example.com' }] }]) {
    expect((await api(page, 'site-settings?locale=tr', 'POST', wrong)).status(), JSON.stringify(wrong)).toBe(400);
  }
});

test('the API follows the levels for content and settings', async ({ page }) => {
  await signIn(page, seedEditor);
  const calls = async (slug: string) => [(await api(page, slug)).status(), (await api(page, `${slug}?locale=tr`, 'POST', {})).status()];
  const all = async () => Object.fromEntries(await Promise.all(['home', 'site-settings', 'menus', 'site-texts'].map(async (slug) => [slug, await calls(slug)])));
  const give = (levels: Partial<Record<Area, Level>>) => {
    const full = Object.fromEntries(AREA_NAMES.map((area) => [area, levels[area] ?? 'none']));
    database(`DELETE FROM role_levels; INSERT INTO role_levels (levels) VALUES ('${JSON.stringify({ 'content-editor': full })}')`);
  };
  try {
    const no = [403, 403];
    give({ members: 'edit' });
    expect(await all()).toEqual({ home: no, 'site-settings': no, menus: no, 'site-texts': no });
    give({ content: 'edit' });
    expect(await all()).toEqual({ home: [200, 200], 'site-settings': no, menus: no, 'site-texts': no });
    give({ settings: 'view' });
    expect(await all()).toEqual({ home: no, 'site-settings': [200, 403], menus: [200, 403], 'site-texts': [200, 403] });
    give({ settings: 'edit' });
    expect(await all()).toEqual({ home: no, 'site-settings': [200, 200], menus: [200, 200], 'site-texts': [200, 200] });
  } finally {
    database('DELETE FROM role_levels');
  }
});

test('no English is left on a board screen, and every CMS screen fits on a phone', async ({ page }) => {
  await page.setViewportSize(phone.viewport);
  await signIn(page);
  const english = /(?<!\p{L})(the|and|or|of|your|you|this|is|are|not|save|edit|create|delete|search|error|field|fields|loading|collections?|globals?|settings|password|email|account|language|locale|add|remove|show|hide|blocked|last|modified|created|select|value|at|untitled|dashboard|api|required|invalid)(?!\p{L})/iu;
  const member = database('SELECT min(id) FROM members');
  const paths = ['/', '/hesabim', '/sistem/kullanicilar', '/sistem/roller', '/sistem/kayitlar', '/cms', '/cms/account', '/cms/bestaat-niet', '/cms/collections/members', '/cms/collections/members/create', `/cms/collections/members/${member}`, '/cms/globals/home?locale=en', '/cms/globals/site-settings', '/cms/globals/menus', '/cms/globals/site-texts', '/cms/globals/application-form?locale=tr', '/cms/globals/application-texts', '/cms/globals/content-texts', '/cms/collections/news', '/cms/collections/news/create', '/cms/collections/photos', '/cms/collections/photos/create', '/basvurular'];
  // Four tabs at the same time; most of the time is waiting.
  await Promise.all([0, 1, 2, 3].map(async () => {
    const tab = await page.context().newPage();
    await tab.setViewportSize(phone.viewport);
    for (let path = paths.shift(); path !== undefined; path = paths.shift()) {
      await tab.goto(portal + path, { waitUntil: 'networkidle' });
      const words = (await tab.locator('body').innerText()).replace(/\S+@\S+/g, '').split('\n').filter((line) => english.test(line));
      expect(words, path).toEqual([]);
      expect(await tab.title(), path).not.toMatch(english);
      expect(await tab.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${path} is wider than the phone`).toBeLessThanOrEqual(0);
    }
  }));
  // What goes wrong is said in Turkish as well.
  await page.goto(`${portal}/cms/collections/members/create`);
  await page.locator('#field-firstName').fill('Deneme');
  await page.getByRole('button', { name: 'Kaydet' }).click();
  await expect(page.getByText(/geçersiz/).first()).toBeVisible();
  const { errors } = await (await api(page, 'menus?locale=tr', 'POST', { header: [{ label: 'x', link: 'haberler' }] })).json();
  expect(JSON.stringify(errors)).not.toMatch(/\b(the|following|invalid|field is)\b/i);
});
