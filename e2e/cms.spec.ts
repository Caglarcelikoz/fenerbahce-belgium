import { expect, type Page, test } from '@playwright/test';
import { seedEditor } from '../src/seed/data';
import { database, portal, signIn } from './portal';

// Our own bar, menu and first screen stand around the screens of Payload. Run these after every update of Payload.

const bar = (page: Page) => page.getByRole('navigation', { name: 'Bölümler' });
const menu = (page: Page, name: string) => page.getByRole('navigation', { name, exact: true });
const places = (page: Page, name: string) => menu(page, name).getByRole('link');

test('the same menu leads through the portal and the CMS', async ({ page }) => {
  await signIn(page);
  await expect(bar(page).getByRole('link')).toHaveText(['Yönetim', 'İçerik', 'Sistem']);
  await expect(menu(page, 'Yönetim').getByRole('link', { name: 'Genel bakış' })).toHaveAttribute('aria-current', 'page');

  // A rule is a screen of the CMS, and still stands under Yönetim.
  await menu(page, 'Yönetim').getByRole('link', { name: 'Aidat tutarları' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Aidat tutarları' })).toBeVisible();
  await expect(bar(page).getByRole('link', { name: 'Yönetim' })).toHaveAttribute('aria-current', 'true');
  await expect(menu(page, 'Yönetim').getByRole('link', { name: 'Aidat tutarları' })).toHaveAttribute('aria-current', 'page');

  await bar(page).getByRole('link', { name: 'İçerik' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('İçerik özeti');
  await expect(page.locator('.overview li', { hasText: 'Yaz buluşması' })).toContainText('TR taslak');

  // Every place in the menu opens, with the menu still there.
  for (const href of await places(page, 'İçerik').evaluateAll((links) => links.map((link) => link.getAttribute('href')!))) {
    await page.goto(portal + href);
    await expect(page.getByRole('heading', { level: 1 }), href).toBeVisible();
    await expect(menu(page, 'İçerik').locator('[aria-current=page]'), href).toHaveAttribute('href', href);
  }

  await page.getByRole('button', { name: 'Çıkış yap' }).click(); // from inside the CMS
  await expect(page).toHaveURL(`${portal}/giris`);
  await page.goto(`${portal}/cms`);
  await expect(page).toHaveURL(/\/giris/);
});

test('languages change with a button, and unsaved text is not lost without a question', async ({ page }) => {
  await signIn(page, seedEditor);
  await bar(page).getByRole('link', { name: 'İçerik' }).click();
  await menu(page, 'İçerik').getByRole('link', { name: 'Haberler', exact: true }).click();
  const row = page.locator('tr', { hasText: 'Üye kartları lokalde dağıtılıyor' });
  await expect(row.locator('.cms-badges > span')).toHaveText([/^TR.*yayında$/, /^NL.*eksik$/, /^FR.*eksik$/, /^EN.*eksik$/]);
  await row.getByRole('link', { name: 'Üye kartları lokalde dağıtılıyor' }).click();
  const languages = menu(page, 'Dil');
  await expect(languages.getByRole('link', { name: 'Türkçe' })).toHaveAttribute('aria-current', 'true');
  await expect(languages.getByRole('link', { name: 'Türkçe' }).getByLabel('yayında')).toBeVisible();
  await page.waitForLoadState('networkidle');

  const title = page.locator('#field-title');
  const save = async () => {
    const saved = page.waitForResponse((answer) => answer.request().method() === 'PATCH' && answer.url().includes('/api/news/'));
    await page.getByRole('button', { name: 'Kaydet' }).click();
    expect((await saved).status()).toBe(200);
    await expect(page.getByRole('button', { name: 'Kaydet' })).toBeDisabled(); // nothing left to save
    await page.waitForLoadState('networkidle');
  };
  await title.fill('Değişen başlık');
  await languages.getByRole('link', { name: 'Felemenkçe' }).click();
  const question = page.getByRole('dialog').filter({ hasText: 'Kaydetmeden ayrıl' });
  await expect(question).toBeVisible();
  await question.getByRole('button', { name: 'Bu sayfada kal' }).click();
  await expect(question).toBeHidden();
  await expect(title).toHaveValue('Değişen başlık');
  await title.fill('Üye kartları lokalde dağıtılıyor');
  await save();

  await languages.getByRole('link', { name: 'Felemenkçe' }).click();
  await expect(page).toHaveURL(/locale=nl/);
  await expect(languages.getByRole('link', { name: 'Felemenkçe' })).toHaveAttribute('aria-current', 'true');
  await expect(title).toHaveValue('');
  await title.fill('Lidkaarten af te halen');
  await save();
  await languages.getByRole('link', { name: 'Türkçe' }).click();
  await expect(title).toHaveValue('Üye kartları lokalde dağıtılıyor');

  const id = Number(/news\/(\d+)/.exec(page.url())![1]);
  expect(database(`SELECT string_agg(_locale || ':' || title, '|' ORDER BY _locale) FROM news_locales WHERE _parent_id = ${id} AND title IS NOT NULL`)).toBe('tr:Üye kartları lokalde dağıtılıyor|nl:Lidkaarten af te halen');

  await menu(page, 'İçerik').getByRole('link', { name: 'İçerik özeti' }).click();
  await expect(page.locator('.overview li', { hasText: 'Üye kartları' })).toContainText('NL taslak');
});

test('a content editor sees only content, also on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signIn(page, seedEditor);
  await expect(bar(page).getByRole('link')).toHaveText(['Yönetim', 'İçerik']);
  await bar(page).getByRole('link', { name: 'İçerik' }).click();
  const open = page.getByRole('button', { name: /Menü/ });
  await expect(menu(page, 'İçerik')).toBeHidden();
  await open.click();
  await expect(places(page, 'İçerik')).toHaveText(['İçerik özeti', 'Ana sayfa', 'Haberler', 'Etkinlikler', 'Kulüp haberleri', 'Sayfalar', '20 yılın hikâyesi', 'Sponsorlar', 'Üye avantajları', 'Fotoğraflar', 'Belgeler']);
  await places(page, 'İçerik').filter({ hasText: 'Fotoğraflar' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Fotoğraflar' })).toBeVisible();
  await expect(menu(page, 'İçerik')).toBeHidden(); // closed again on the next page
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});
