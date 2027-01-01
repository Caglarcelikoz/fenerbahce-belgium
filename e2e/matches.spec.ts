import { createServer, type Server } from 'node:http';
import { expect, type Page, test } from '@playwright/test';
import { seedEditor } from '../src/seed/data';
import { exampleGame, exampleMatch, exampleTable } from '../src/shared/matches/example';
import { choose, database, pick, portal, signIn } from './portal';

const site = 'http://localhost:3101';
const hourly = async (page: Page) => expect((await page.request.get(`${portal}/api/hourly`, { headers: { authorization: 'Bearer only-for-tests' } })).status()).toBe(204);
/** As if the last round was four hours ago. */
const again = async (page: Page) => { database(`UPDATE match_source SET checked_at = now() - interval '4 hours'`); await hourly(page); };
const moment = (days: number, hour = '17:00') => `${new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10)}T${hour}Z`;
const idOf = (away: string) => database(`SELECT id FROM matches WHERE away = '${away}' OR home = '${away}'`);

// Stands in for the real source, which the tests never ask.
let source: Server;
let asked = 0;
let coming: object[] = [];
let status = 200;
let games: object[] = [];
let basketball = true;
const played = [
  exampleMatch({ id: '11', date: moment(-6), away: 'Besiktas', status: 'STATUS_FULL_TIME', score: [4, 2] }),
  exampleMatch({ id: '12', date: moment(-40), away: 'Dostlukspor', league: ['club.friendly', 'Club Friendly'], status: 'STATUS_FULL_TIME', score: [5, 0] }),
];
const first = () => [
  exampleMatch({ id: '1', date: moment(3), away: 'Genclerbirligi', venue: 'Şükrü Saracoğlu Stadium' }),
  exampleMatch({ id: '2', date: moment(8, '19:45'), home: 'Denemespor', away: 'Fenerbahce', league: ['uefa.champions', 'UEFA Champions League'] }),
  exampleMatch({ id: '3', date: moment(30), away: 'Goztepe', timeValid: false }),
];

test.beforeAll(async () => {
  source = createServer(({ url }, response) => {
    asked++;
    if (url!.includes('/competitions/E/')) return void response.writeHead(basketball ? status : 500).end(JSON.stringify({ data: games }));
    response.writeHead(status).end(JSON.stringify(url!.includes('uefa.champions/standings') ? exampleTable(40, 0) : url!.includes('standings') ? exampleTable() : { events: url!.includes('fixture') ? coming : played }));
  });
  await new Promise<void>((ready) => source.listen(3198, 'localhost', ready));
  database('UPDATE match_source SET checked_at = NULL, succeeded_at = NULL');
  coming = first();
  games = [
    exampleGame({ id: 'E2026_1', date: `${moment(6, '17:45').slice(0, -1)}:00Z` }),
    exampleGame({ id: 'E2026_2', date: `${moment(-4).slice(0, -1)}:00Z`, home: ['PAN', 'Panathinaikos Sponsor Athens'], away: ['ULK', 'Fenerbahce Sponsor Istanbul'], score: [71, 90] }),
  ];
});
test.afterAll(async () => {
  await new Promise((done) => source.close(done));
  database(`UPDATE news SET match_id = NULL; DELETE FROM matches WHERE id IN (SELECT match_id FROM match_sources) OR away = 'Elle Voleybol' OR away = 'Ikizspor'; DELETE FROM match_sources; DELETE FROM tasks WHERE area = 'tickets'; UPDATE match_source SET active = true, checked_at = now(), succeeded_at = now(), standings = NULL, standings_at = NULL, europe = NULL, europe_at = NULL`);
});

test('matches and the table come in and show on the site, friendlies do not', async ({ page }) => {
  await Promise.all([hourly(page), hourly(page)]);
  await hourly(page);
  expect(asked).toBe(5); // one round: coming, played, two tables and basketball
  expect(database('SELECT count(*) FROM match_sources WHERE match_id IS NOT NULL')).toBe('7');

  await page.goto(`${site}/tr/maclar`);
  const next = page.getByRole('region', { name: 'Sıradaki maçlar' });
  await expect(next.getByRole('listitem').filter({ hasText: 'Gençlerbirliği' })).toContainText('18:00');
  await expect(next.getByRole('listitem').filter({ hasText: 'Denemespor' })).toContainText('Şampiyonlar Ligi');
  await next.getByText('Sonraki maçlar').click();
  await expect(next.getByRole('listitem').filter({ hasText: 'Göztepe' })).toContainText('Saat belli değil');
  await expect(page.getByRole('region', { name: 'Son sonuçlar' }).getByRole('listitem').filter({ hasText: 'Beşiktaş' })).toContainText(/4.*2/);
  await expect(page.getByText('Dostlukspor')).toHaveCount(0);
  const table = page.getByRole('region', { name: 'Süper Lig puan durumu' });
  await expect(table.getByRole('row')).toHaveCount(11);
  await expect(table.locator('[aria-current=true]')).toContainText('Fenerbahçe');

  const europe = page.getByRole('region', { name: 'Şampiyonlar Ligi puan durumu' });
  await expect(europe.getByRole('row')).toHaveCount(6); // the clubs near us
  await europe.getByText('Tüm tablo (10)').click();
  await expect(europe.getByRole('row')).toHaveCount(11);

  await page.goto(`${site}/nl/maclar`);
  await expect(page.getByRole('region', { name: 'Stand Champions League' })).toBeVisible();
  await page.goto(`${site}/nl/maclar?brans=basketball`);
  await expect(page.getByRole('region', { name: 'Volgende matchen' }).getByRole('listitem')).toHaveCount(2); // one of them by hand
  await expect(page.getByRole('listitem').filter({ hasText: 'Example Basket' })).toContainText('18:45');
  await expect(page.getByRole('region', { name: 'Laatste uitslagen' })).toContainText(/Panathinaikos71Fenerbahçe90.*EuroLeague/);
  await expect(page.getByText('Sponsor')).toHaveCount(0);
  await expect(page.getByRole('table')).toHaveCount(0);
});

test('a correction wins until it is removed, and a match can be hidden', async ({ page }) => {
  await signIn(page);
  const id = idOf('Gençlerbirliği');
  await page.goto(`${portal}/maclar/${id}`);
  await page.getByLabel('Yer (boş kalabilir)').fill('Ankara');
  await page.getByLabel('Belçika saati').fill('20:30');
  await page.getByRole('button', { name: 'Kaydet' }).click();
  await expect(page.getByRole('heading', { name: 'Yönetimin düzelttikleri' })).toBeVisible();

  coming = [exampleMatch({ id: '1', date: moment(4), away: 'Genclerbirligi', venue: 'Eryaman Stadium', league: ['tur.cup', 'Turkish Cup'] }), ...first().slice(1)];
  await again(page);
  expect(database(`SELECT venue, competition, to_char(kickoff AT TIME ZONE 'Europe/Brussels', 'HH24:MI'), corrected FROM matches WHERE id = ${id}`)).toBe('Ankara|Türkiye Kupası|20:30|["kickoff", "timeKnown", "venue"]');
  await page.goto(`${site}/tr/maclar`);
  await expect(page.getByRole('listitem').filter({ hasText: 'Gençlerbirliği' })).toContainText('20:30');

  await page.goto(`${portal}/maclar/${id}`);
  await expect(page.getByText('Kaynak: Eryaman Stadyumu')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Kaynak başka bir saat veriyor' })).toBeVisible();
  await page.getByRole('button', { name: 'Kaynağa geri dön' }).click();
  await expect(page.getByRole('heading', { name: 'Yönetimin düzelttikleri' })).toHaveCount(0);
  expect(database(`SELECT venue, corrected FROM matches WHERE id = ${id}`)).toBe('Eryaman Stadyumu|[]');
  await expect(page.getByLabel('Belçika saati')).toHaveValue('18:00');

  await page.getByLabel('Sitede gizle').check();
  await page.getByRole('button', { name: 'Kaydet' }).click();
  await expect(page.getByText('Kaydedildi.')).toBeVisible();
  await again(page);
  await page.goto(`${site}/tr/maclar`);
  await expect(page.getByText('Gençlerbirliği')).toHaveCount(0);
});

test('another kick-off gives a task with a text to send, and nothing is sent', async ({ page }) => {
  const messages = database('SELECT count(*) FROM sent_messages');
  const id = idOf('Denemespor');
  coming = [...first().slice(0, 1), exampleMatch({ id: '2', date: moment(9, '17:45'), home: 'Denemespor', away: 'Fenerbahce', league: ['uefa.champions', 'UEFA Champions League'] }), exampleMatch({ id: '3', date: moment(31, '16:00'), away: 'Goztepe' })];
  await again(page);
  await again(page);
  expect(database(`SELECT string_agg(title, ',') FROM tasks WHERE NOT done AND title LIKE 'Maç saati%'`)).toBe('Maç saati değişti: Denemespor - Fenerbahçe'); // a first time for Göztepe is no change
  await signIn(page);
  await page.getByRole('link', { name: 'Maç saati değişti: Denemespor' }).click();
  await expect(page).toHaveURL(`${portal}/maclar/${id}`);
  await expect(page.getByText('Het nieuwe tijdstip van Denemespor - Fenerbahçe')).toContainText('18:45');
  await page.getByRole('button', { name: 'Tamamlandı' }).click();
  await expect(page.getByRole('button', { name: 'Tamamlandı' })).toHaveCount(0);
  expect(database('SELECT count(*) FROM sent_messages')).toBe(messages);
});

test('when one source fails, the other still comes in', async ({ page }) => {
  basketball = false;
  const good = coming;
  coming = [...good, exampleMatch({ id: '9', date: moment(40), away: 'Yenispor' })];
  const before = database('SELECT succeeded_at FROM match_source');
  await again(page);
  expect(idOf('Yenispor')).toMatch(/^\d+$/);
  expect(idOf('Example Basket')).toMatch(/^\d+$/);
  expect(database('SELECT succeeded_at FROM match_source')).toBe(before);
  basketball = true;
});

test('a refused answer changes nothing, and a match that left the source stays', async ({ page }) => {
  const all = () => database(`SELECT md5(string_agg(m::text, ',' ORDER BY id)) FROM matches m`);
  const before = all();
  const good = coming;
  games = [...games, { identifier: 'x' }];
  coming = [exampleMatch({ id: '77', date: moment(5), away: 'Yarimspor' }), { id: '78' }];
  await again(page);
  status = 503;
  await again(page);
  expect(all()).toBe(before);

  status = 200;
  games = games.slice(0, 2);
  coming = good.slice(0, 2);
  await again(page);
  await again(page);
  expect(idOf('Göztepe')).toMatch(/^\d+$/);
  expect(database(`SELECT count(*) FROM tasks WHERE title LIKE 'Maç kaynakta artık yok: Fenerbahçe - Göztepe'`)).toBe('1');

  await signIn(page);
  database(`UPDATE match_source SET checked_at = now(), succeeded_at = now() - interval '3 days'`);
  for (const path of ['/', '/maclar']) {
    await page.goto(portal + path);
    await expect(page.getByText('48 saatten uzun süredir güncellenemiyor'), path).toBeVisible();
  }
});

test('the board adds a match by hand, and says whether a doubtful one is the same', async ({ page }) => {
  await signIn(page);
  const add = async (away: string, sport: string, competition: string, days: number) => {
    await page.goto(`${portal}/maclar/yeni`);
    await page.getByRole('button', { name: 'Maçı ekle' }).click();
    await expect(page.getByText('Maçın gününü seç.')).toBeVisible();
    await pick(page, 'sport', sport);
    await page.getByLabel('Lig veya kupa').fill(competition);
    await page.getByLabel('Deplasman takımı', { exact: true }).fill(away);
    await page.getByLabel('Gün').fill(moment(days).slice(0, 10));
    await page.getByRole('button', { name: 'Maçı ekle' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toContainText(away);
    return /maclar\/(\d+)/.exec(page.url())![1];
  };
  await add('Elle Voleybol', 'volleyball', 'Sultanlar Ligi', 14);
  const own = await add('Ikizspor', 'football', 'Kupa', 15);
  coming = [...coming, exampleMatch({ id: '5', date: moment(15), away: 'Ikizspor' })];
  database(`UPDATE match_source SET checked_at = now() - interval '6 minutes'`);
  await page.goto(`${portal}/maclar`);
  await page.getByRole('button', { name: 'Şimdi güncelle' }).click();
  await expect(page.getByText('Maçlar güncellendi.')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Bu maç listede var mı?' })).toBeVisible();
  expect(database(`SELECT count(*) FROM matches WHERE away = 'Ikizspor'`)).toBe('1');
  await pick(page, 'match', own);
  await page.getByRole('button', { name: 'Kaydet' }).click();
  await expect(page.getByRole('heading', { name: 'Bu maç listede var mı?' })).toHaveCount(0);
  expect(database(`SELECT match_id FROM match_sources WHERE external_id = '5'`)).toBe(own);
  expect(database(`SELECT competition FROM matches WHERE id = ${own}`)).toBe('Süper Lig');
  expect(database(`SELECT count(*) FROM tasks WHERE NOT done AND title LIKE 'Bu maç listede%'`)).toBe('0');
  await choose(page, 'Branş', 'Voleybol');
  await expect(page.getByRole('link', { name: 'Elle Voleybol' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Ikizspor' })).toHaveCount(0);
});

test('an editor links news to a match but does not get to the matches', async ({ page }) => {
  await signIn(page, seedEditor);
  expect((await page.goto(`${portal}/maclar`))!.status()).toBe(404);
  const news = database(`SELECT n.id FROM news n JOIN news_locales l ON l._parent_id = n.id WHERE l._locale = 'tr' AND l.state = 'published' AND n.publish_on < now() ORDER BY n.publish_on DESC LIMIT 1`);
  const own = idOf('Göztepe');
  await page.goto(`${portal}/cms/collections/news/${news}?locale=tr`, { waitUntil: 'networkidle' });
  await page.locator('#field-match').getByRole('combobox').fill('Göztepe');
  await page.getByRole('option', { name: /Göztepe/ }).click();
  await page.getByRole('button', { name: /Kaydet|Yayınla|Güncelle/ }).first().click();
  await expect.poll(() => database(`SELECT match_id FROM news WHERE id = ${news}`)).toBe(own);
  await page.goto(`${site}/tr/haberler`);
  await page.locator(`a[href*="/haber/${news}"], a[href$="-${news}"]`).first().click();
  await expect(page.getByRole('region', { name: 'Maç', exact: true })).toContainText('Göztepe');
  expect((await page.request.fetch(`${portal}/api/matches/${own}`, { method: 'PATCH', headers: { origin: portal }, data: { hidden: true } })).status()).toBe(403);
});

test('one switch stops the source and takes the table off the site', async ({ page }) => {
  await signIn(page);
  await page.goto(`${portal}/cms/globals/match-source`, { waitUntil: 'networkidle' });
  await page.locator('#field-active').click();
  await page.getByRole('button', { name: 'Kaydet' }).click();
  await expect.poll(() => database('SELECT active FROM match_source')).toBe('f');
  const before = asked;
  await again(page);
  expect(asked).toBe(before);
  await page.goto(`${site}/tr/maclar`);
  await expect(page.getByText('Beşiktaş')).toBeVisible(); // matches stay
  await expect(page.getByRole('table')).toHaveCount(0);
  await page.goto(`${portal}/maclar`);
  await expect(page.getByText('Otomatik güncelleme kapalı.')).toBeVisible();
});
