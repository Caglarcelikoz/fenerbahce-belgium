import { readFileSync } from 'node:fs';
import { expect, type Page, test } from '@playwright/test';
import { secondBoardUser, seedEditor } from '../src/seed/data';
import { type Area, AREA_NAMES, type Level } from '../src/shared/roles/roles';
import { choose, database, portal, signIn } from './portal';

const api = (page: Page, path: string, method = 'GET', data?: object) => page.request.fetch(`${portal}/api${path}`, { method, headers: { origin: portal }, data });
const status = async (...call: Parameters<typeof api>) => (await api(...call)).status();
const idOf = (firstName: string) => database(`SELECT id FROM members WHERE first_name = '${firstName}'`);
const memberOf = (id: string) => database(`SELECT member_number IS NOT NULL, valid_until::date FROM members WHERE id = ${id}`);
const belgium = (plusDays = 0) => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Brussels' }).format(Date.now() + plusDays * 86_400_000);
const inTurkish = (day: string) => day.split('-').reverse().join('.');
const yearLater = (day: string, minus = 1) => {
  const [year, month, date] = day.split('-').map(Number);
  return new Date(Date.UTC(year + 1, month - 1, date - minus)).toISOString().slice(0, 10);
};
const form = (page: Page) => page.getByRole('form', { name: 'Ödeme gir' });
const row = (page: Page, text: string) => page.locator('#odemeler').getByRole('listitem').filter({ hasText: text });

function giveEditor(levels: Partial<Record<Area, Level>>) {
  const all = Object.fromEntries(AREA_NAMES.map((area) => [area, levels[area] ?? 'none']));
  database(`DELETE FROM role_levels; INSERT INTO role_levels (levels) VALUES ('${JSON.stringify({ 'content-editor': all })}')`);
}
test.afterEach(() => { database('DELETE FROM role_levels'); });

/** Someone new, who has not paid. */
async function newMember(page: Page, firstName: string) {
  const { doc } = await (await api(page, '/members', 'POST', { firstName, lastName: 'Ödeme Denemesi', feeType: 'standard' })).json();
  return String(doc.id);
}
async function pay(page: Page, amount: string, { paidOn, method }: { paidOn?: string; method?: string } = {}) {
  await expect(form(page).or(page.getByRole('button', { name: 'Ödeme gir' }))).toBeVisible();
  if (!(await form(page).isVisible())) await page.getByRole('button', { name: 'Ödeme gir' }).click();
  await form(page).getByLabel('Tutar (€)').fill(amount);
  if (paidOn) await form(page).getByLabel('Ödeme tarihi').fill(paidOn);
  if (method) await form(page).getByText(method).click();
  await form(page).getByRole('button', { name: 'Ödemeyi onayla' }).click();
}
async function reverse(page: Page, text: string, reason: string) {
  const payment = row(page, text);
  if (!(await payment.getByLabel('Neden').isVisible())) await payment.locator('summary').click();
  await payment.getByLabel('Neden').fill(reason);
  await payment.getByRole('button', { name: 'Ödemeyi geri al' }).click();
}

test('the first full fee makes a member; less stays open and more is support', async ({ page }) => {
  await signIn(page);
  const id = await newMember(page, 'Parça');
  await page.goto(`${portal}/uyeler/${id}`);
  await expect(form(page).getByLabel('Tutar (€)')).toHaveValue('80');
  await pay(page, '1.000');
  await expect(form(page).getByText('Tutarı 80 veya 80,50 gibi yaz.')).toBeVisible();
  await expect(form(page).getByLabel('Tutar (€)')).toHaveValue('1.000'); // what was typed stays

  await form(page).getByLabel('Tutar (€)').fill('30,50');
  await expect(form(page).getByText('49,50 € eksik kalır.')).toBeVisible();
  await pay(page, '30,50', { method: 'Nakit' });
  await expect(page.getByText('49,50 € daha eksik')).toBeVisible();
  await expect(row(page, '30,50 €')).toContainText('Eksik ödeme');
  await expect(row(page, '30,50 €')).toContainText('Nakit');
  await expect(page.locator('main').getByText('Ödeme bekliyor')).toBeVisible();
  expect(memberOf(id)).toBe('f|');

  // Money stays on record, so this person cannot be deleted any more.
  expect(await status(page, `/members/${id}`, 'DELETE')).toBe(400);

  await page.reload();
  await expect(form(page).getByLabel('Tutar (€)')).toHaveValue('49,5');
  await form(page).getByLabel('Tutar (€)').fill('60');
  await expect(form(page).getByText('10,50 € destek')).toBeVisible();
  await pay(page, '60');
  const end = yearLater(belgium());
  await expect(page.getByText(`üyelik dönemi ${inTurkish(belgium())} – ${inTurkish(end)}`)).toBeVisible();
  await expect(page.locator('main').getByText('Aktif', { exact: true })).toBeVisible();
  expect(memberOf(id)).toBe(`t|${end}`);
  expect(database(`SELECT string_agg(concat_ws(':', amount, expected, support, method), ' ' ORDER BY id) FROM payments WHERE member_id = ${id} AND period_id IS NOT NULL`)).toBe('30.5:80:0:cash 60:80:10.5:bank');

  // Renewed early: it follows on. The same amount on the same day needs a second look.
  await pay(page, '80');
  await expect(page.getByText(`üyelik dönemi ${inTurkish(yearLater(belgium(), 0))}`)).toBeVisible();
  await pay(page, '80');
  await expect(form(page).getByText('Bu gerçekten ikinci bir ödeme.')).toBeVisible();
  expect(database(`SELECT count(*) FROM payments WHERE member_id = ${id}`)).toBe('3');
});

test('a late renewal starts on the day of payment', async ({ page }) => {
  await signIn(page);
  const id = idOf('Tolga');
  await page.goto(`${portal}/uyeler/${id}`);
  await pay(page, '80', { paidOn: belgium(-3) });
  await expect(page.getByText('Ödeme onaylandı.')).toBeVisible();
  expect(database(`SELECT max(starts_on)::date FROM membership_periods WHERE member_id = ${id}`)).toBe(belgium(-3));
  await expect(page.locator('main').getByText('Aktif', { exact: true })).toBeVisible();
  await reverse(page, inTurkish(belgium(-3)), 'deneme');
  await expect(page.locator('main').getByText('Süresi doldu')).toBeVisible();
});

test('a mistake is reversed with a reason, and everything is calculated again', async ({ page }) => {
  await signIn(page);
  const id = await newMember(page, 'Yanlış');
  await page.goto(`${portal}/uyeler/${id}`);
  await pay(page, '80');
  await expect(page.getByText('Ödeme onaylandı.')).toBeVisible();
  const [number, period] = [database(`SELECT member_number FROM members WHERE id = ${id}`), database(`SELECT starts_on, ends_on FROM membership_periods WHERE member_id = ${id}`)];
  await pay(page, '85');
  await expect(row(page, '85 €')).toContainText('5 € destek');

  await reverse(page, '80 € ·', 'x');
  await expect(row(page, '80 € ·').getByText('Kısa bir neden yaz.')).toBeVisible();
  await row(page, '80 € ·').getByLabel('Neden').fill('önce bu');
  await row(page, '80 € ·').getByRole('button', { name: 'Ödemeyi geri al' }).click();
  await expect(row(page, '80 € ·').getByText('Önce daha yeni ödemeyi geri al.')).toBeVisible();

  await reverse(page, '85 €', 'Yanlış kişiye yazıldı, gizli sebep');
  await expect(row(page, '85 €')).toContainText('gizli sebep');
  await expect(row(page, '85 €')).toContainText('Geri alındı');
  await expect(page.locator('main').getByText('Aktif', { exact: true })).toBeVisible();
  await reverse(page, '80 € ·', 'Yöntem yanlış');
  await expect(page.locator('main').getByText('Ödeme bekliyor')).toBeVisible();
  expect(database(`SELECT member_number, valid_until IS NULL, (SELECT count(*) FROM membership_periods WHERE member_id = ${id}), (SELECT count(*) FROM payments WHERE member_id = ${id}) FROM members WHERE id = ${id}`)).toBe(`${number}|t|0|2`);

  // Entered again a month later, the period is the same as before the mistake.
  database(`UPDATE payments SET confirmed_on = confirmed_on - interval '30 days', paid_on = paid_on - interval '30 days' WHERE member_id = ${id}`);
  await page.reload();
  await pay(page, '80', { paidOn: belgium(-30), method: 'Nakit' });
  await expect(page.getByText('Ödeme onaylandı.')).toBeVisible();
  expect(database(`SELECT starts_on + interval '30 days', ends_on > now() FROM membership_periods WHERE member_id = ${id}`)).toBe(`${period.split('|')[0]}|t`);

  expect(database(`SELECT string_agg(action::text, ',' ORDER BY id) FROM log_entries WHERE collection = 'members' AND record = '${id}'`)).toBe('created,payment-confirmed,payment-confirmed,payment-reversed,payment-reversed,payment-confirmed');
  expect(database("SELECT count(*) FROM log_entries l WHERE l::text LIKE '%gizli sebep%'")).toBe('0');
});

test('refuses a payment for someone removed, a child, and a day in the future', async ({ page }) => {
  await signIn(page);
  for (const [name, text] of [['Ege', 'aidattan muaf'], ['Ümit', 'üyelikten çıkarıldı']]) {
    await page.goto(`${portal}/uyeler/${idOf(name)}`);
    await expect(page.locator('main').getByText(text).first()).toBeVisible();
    await expect(form(page).or(page.getByRole('button', { name: 'Ödeme gir' }))).toHaveCount(0);
  }
  const id = await newMember(page, 'Yarın');
  await page.goto(`${portal}/uyeler/${id}`);
  await form(page).getByLabel('Ödeme tarihi').evaluate((input) => input.removeAttribute('max'));
  await pay(page, '80', { paidOn: belgium(2) });
  await expect(form(page).getByText('Ödeme tarihi bugünden sonra olamaz.')).toBeVisible();
  expect(await status(page, `/members/${id}`, 'DELETE')).toBe(200);
});

test('amounts are changed in the CMS, without touching what is already paid', async ({ page }) => {
  await signIn(page);
  const year = belgium().slice(0, 4);
  const fee = database(`SELECT id FROM fees WHERE year = ${year}`);
  const paid = () => database("SELECT string_agg(concat_ws(':', id, amount, expected, support, period_id), ' ' ORDER BY id) FROM payments") + database("SELECT string_agg(concat_ws(':', id, starts_on, ends_on), ' ' ORDER BY id) FROM membership_periods");
  const before = paid();

  await page.goto(`${portal}/aidat`);
  await page.getByRole('main').getByRole('link', { name: 'Aidat tutarları' }).click();
  await expect(page.getByText(year, { exact: true }).first()).toBeVisible();
  await page.goto(`${portal}/cms/collections/fees/${fee}`);
  await page.locator('#field-standard').fill('90');
  await page.locator('#action-save').click();
  await expect.poll(() => database(`SELECT standard FROM fees WHERE id = ${fee}`)).toBe('90');
  expect(paid()).toBe(before);
  expect(database(`SELECT action, details FROM log_entries WHERE collection = 'fees' ORDER BY id DESC LIMIT 1`)).toBe('changed|standard');
  for (const wrong of [{ standard: 80.555 }, { standard: -1 }, { standard: null }, { year: 2026.5 }]) expect(await status(page, `/fees/${fee}`, 'PATCH', wrong), JSON.stringify(wrong)).toBe(400);
  expect(await status(page, '/fees', 'POST', { year: Number(year), standard: 10 })).toBe(400);

  const id = await newMember(page, 'Yeni Tutar');
  await page.goto(`${portal}/uyeler/${id}`);
  await expect(form(page).getByLabel('Tutar (€)')).toHaveValue('90');
  database(`UPDATE fees SET standard = 80 WHERE id = ${fee}; DELETE FROM members WHERE id = ${id}`);
});

test('totals per year are the sum of the payments, and the lists can be filtered', async ({ page }) => {
  database(`UPDATE payments SET paid_on = '2025-12-31T12:00:00Z' WHERE id = (SELECT min(id) FROM payments WHERE member_id = ${idOf('Işıl')})`);
  await signIn(page);
  await page.goto(`${portal}/aidat`);
  const years = page.locator('section', { hasText: 'Yıllara göre gelir' }).getByRole('listitem');
  const money = (text: string) => Number(text.replaceAll('.', '').replace(',', '.'));
  const shown = (await years.allTextContents()).map((text) => {
    const [, year, total, fee, support, bank, cash, count] = /^(\d{4})([\d.,]+) €Aidat ([\d.,]+) € · Destek ([\d.,]+) € · Banka ([\d.,]+) € · Nakit ([\d.,]+) € · (\d+) ödeme.*$/.exec(text)!;
    return [year, ...[total, fee, support, bank, cash, count].map(money)].join('|');
  });
  expect(shown.join('\n')).toBe(database(`
    SELECT extract(year FROM paid_on)::int, trim_scale(sum(amount)), trim_scale(sum(amount - support)), trim_scale(sum(support)),
      trim_scale(coalesce(sum(amount) FILTER (WHERE method = 'bank'), 0)), trim_scale(coalesce(sum(amount) FILTER (WHERE method = 'cash'), 0)), count(*)
    FROM payments WHERE reversed_on IS NULL GROUP BY 1 ORDER BY 1 DESC`));

  await choose(page, 'Yıl', '2025');
  await expect(page.locator('main li').filter({ hasText: 'Işıl Deneme' })).toContainText('25 € destek');
  await page.getByRole('link', { name: 'Yıl filtresini kaldır' }).click();
  await expect(page).toHaveURL(`${portal}/aidat`);
  await page.getByLabel('Üye adı').fill('GUL');
  await page.getByRole('button', { name: 'Ara' }).click();
  await expect(page.getByText('1 ödeme bulundu.')).toBeVisible();
  await choose(page, 'Durum', 'Eksik ödeme');
  await expect(page.locator('main li').filter({ hasText: 'Gül Bekleyen' })).toContainText('20 €');
  await page.goto(`${portal}/aidat?ara=yokboyle`);
  await expect(page.getByText('0 ödeme bulundu.')).toBeVisible();

  await page.getByRole('link', { name: 'Ödeme bekleyenler' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Ödeme bekleyenler');
  const due = (name: string) => page.locator('main li').filter({ hasText: name });
  await expect(due('Gül Bekleyen')).toContainText(/20 € ödedi, kalan tutar.*30 €/);
  await expect(due('Işıl Deneme')).toContainText('60 gün içinde bitiyor');
  await expect(due('Şirin')).toContainText('Süresi doldu');
  for (const name of ['Deniz Örnek', 'Ege', 'Ümit']) await expect(due(name)).toHaveCount(0);
  await choose(page, 'Durum', 'Süresi doldu');
  await expect(due('Gül Bekleyen')).toHaveCount(0);

  await page.setViewportSize({ width: 390, height: 844 });
  for (const path of ['/aidat', '/aidat/bekleyenler', `/uyeler/${idOf('Gül')}`]) {
    await page.goto(portal + path);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth), path).toBe(390);
  }
});

test('a board member sees payments but cannot process them, also not around the screen', async ({ page }) => {
  const cookie = await signIn(page, secondBoardUser);
  const id = idOf('Işıl');
  await page.goto(`${portal}/uyeler/${id}#odemeler`);
  await expect(row(page, '75 €')).toBeVisible();
  await expect(page.getByText('Ödeme gir')).toHaveCount(0);
  await expect(page.getByText('Geri al', { exact: true })).toHaveCount(0);

  const state = () => database('SELECT (SELECT string_agg(p::text, chr(10) ORDER BY id) FROM payments p), (SELECT string_agg(f::text, chr(10) ORDER BY id) FROM fees f), (SELECT count(*) FROM membership_periods)');
  const before = state();
  const payment = database(`SELECT min(id) FROM payments WHERE member_id = ${id}`);
  expect(await status(page, '/payments')).toBe(200);
  const body = { member: Number(id), amount: 80, expected: 80, feeType: 'standard', support: 0, paidOn: '2026-01-01', confirmedOn: '2026-01-01', method: 'bank' };
  expect(await status(page, '/payments', 'POST', body)).toBe(403);
  expect(await status(page, `/payments/${payment}`, 'PATCH', { amount: 1 })).toBe(403);
  expect(await status(page, `/payments/${payment}`, 'DELETE')).toBe(403);
  expect(await status(page, '/fees')).toBe(200);
  expect(await status(page, '/fees', 'POST', { year: 2090, standard: 1 })).toBe(403);
  expect(await status(page, '/fees?where[id][exists]=true', 'PATCH', { standard: 1 })).toBe(403);

  const manifest: { node: Record<string, { filename: string }> } = JSON.parse(readFileSync('.next/server/server-reference-manifest.json', 'utf8'));
  const own = Object.entries(manifest.node).filter(([, { filename }]) => filename === 'src/portal/payments/actions.ts');
  expect(own).toHaveLength(2);
  const call = async (target: string) => {
    const answers = [];
    for (const [action] of own) {
      const fields = { '1_id': target, '1_amount': '80', '1_paidOn': '2026-01-01', '1_method': 'bank', '1_reason': 'deneme' };
      answers.push((await page.request.post(`${portal}/uyeler/${id}`, { headers: { cookie: `payload-token=${cookie}`, origin: portal, 'next-action': action }, multipart: { ...fields, 0: '[{},"$K1"]' } })).status());
    }
    return answers;
  };
  expect([...(await call(id)), ...(await call(payment))]).toEqual([404, 404, 404, 404]);
  expect(state()).toBe(before);

  // An administrator cannot go around the rules through the API either.
  await page.context().clearCookies();
  await signIn(page);
  expect(await status(page, '/payments', 'POST', body)).toBe(403);
  expect(await status(page, `/payments/${payment}`, 'DELETE')).toBe(403);
  expect(state()).toBe(before);
});

test('payments and members are two separate permissions', async ({ page }) => {
  await signIn(page, seedEditor);
  await page.goto(`${portal}/aidat`);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Sayfa bulunamadı');
  expect(await status(page, '/payments')).toBe(403);

  giveEditor({ members: 'view' });
  await page.goto(`${portal}/uyeler/${idOf('Işıl')}`);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Işıl Deneme');
  await expect(page.getByRole('heading', { name: 'Ödemeler' })).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Aidat', exact: true })).toHaveCount(0);

  giveEditor({ payments: 'edit' });
  await page.goto(`${portal}/aidat`);
  await expect(page.getByText('75 €').first()).toBeVisible();
  await expect(page.locator('main')).not.toContainText('Işıl');
  expect(await (await api(page, '/payments?depth=3')).text()).not.toContain('Işıl');
  for (const path of ['/aidat/bekleyenler', `/uyeler/${idOf('Işıl')}`]) {
    await page.goto(portal + path);
    await expect(page.getByRole('heading', { level: 1 }), path).toHaveText('Sayfa bulunamadı');
  }
});
