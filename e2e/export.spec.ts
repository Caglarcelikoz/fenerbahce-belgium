import { readFileSync } from 'node:fs';
import { expect, type Page, test } from '@playwright/test';
import { secondBoardUser, seedEditor } from '../src/seed/data';
import { type Cell, readWorkbook } from '../src/shared/waiting/xlsx';
import { database, portal, signIn } from './portal';

const NAMES = ['Özet', 'Üyeler', 'Ödemeler', 'Ödemeyenler', 'Sponsorlar', 'Ayrılanlar'];
const get = (page: Page) => page.request.get(`${portal}/aidat/excel`, { headers: { origin: portal }, maxRedirects: 0 });

test('the board downloads one Excel file that equals the register and the payments', async ({ page }) => {
  const odd = database(`INSERT INTO members (first_name, last_name, fee_type, account_status, address) VALUES ('=1+1', 'Formül', 'standard', 'none', '@Straat 1') RETURNING id`).split('\n')[0];
  try {
    await signIn(page, secondBoardUser);
    await page.goto(`${portal}/aidat`);
    await expect(page.getByText(/Standart .*€/).first()).toBeVisible();
    const download = page.waitForEvent('download');
    await page.getByRole('link', { name: 'Excel dosyası indir' }).click();
    const file = await download;
    expect(file.suggestedFilename()).toMatch(/^fenerbahce-belcika-\d{4}-\d\d-\d\d\.xlsx$/);
    const sheets = readWorkbook(readFileSync(await file.path()), NAMES);
    expect([...sheets.keys()]).toEqual(NAMES);
    const column = (sheet: string, heading: string): Cell[] => {
      const rows = sheets.get(sheet)!;
      const at = [...rows.get(4)!].find(([, name]) => name === heading)![0];
      return [...rows].filter(([row]) => row > 4).flatMap(([, cells]) => cells.get(at) ?? []);
    };
    const total = (cells: Cell[]) => cells.reduce<number>((sum, cell) => sum + Number(cell), 0);
    const paid = Number(database('SELECT sum(amount) FROM payments WHERE reversed_on IS NULL'));
    expect(total(column('Ödemeler', 'Tutar (€)'))).toBeCloseTo(paid);
    expect(total(column('Özet', 'Aidat ve destek'))).toBeCloseTo(paid);
    expect(column('Üyeler', 'Ad')).toHaveLength(Number(database('SELECT count(*) FROM members WHERE deactivated_on IS NULL')));
    expect(column('Ayrılanlar', 'Ad')).toContain('Ümit');
    expect(column('Üyeler', 'Ad')).toContain('=1+1'); // as it is; the cell is marked as text
    expect(database("SELECT details FROM log_entries WHERE action = 'exported' ORDER BY id DESC LIMIT 1")).toMatch(/^Excel: \d+ üye, \d+ ödeme$/);
  } finally {
    database(`DELETE FROM members WHERE id = ${odd}`);
  }
});

test('only who sees members and payments gets the file', async ({ page }) => {
  await signIn(page, seedEditor);
  expect((await get(page)).status()).toBe(404);
  try {
    for (const levels of [{ members: 'edit' }, { payments: 'edit' }]) {
      database(`DELETE FROM role_levels; INSERT INTO role_levels (levels) VALUES ('${JSON.stringify({ 'content-editor': levels })}')`);
      expect((await get(page)).status()).toBe(404);
    }
    await page.goto(`${portal}/aidat`);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Aidat ve ödemeler');
    await expect(page.getByRole('link', { name: 'Excel dosyası indir' })).toHaveCount(0);
  } finally {
    database('DELETE FROM role_levels');
  }
});
