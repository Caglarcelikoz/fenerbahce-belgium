import { readFileSync } from 'node:fs';
import { type Browser, expect, type Page, test } from '@playwright/test';
import { secondBoardUser, seedEditor } from '../src/seed/data';
import { enter, newMember, site, visitor } from './member';
import { database, lastMail, mailCount, pick, portal, signIn } from './portal';

// Every event here begins with "Zz", so the clean-up finds them all.

type More = { more?: string; question?: string };
const words = { root: { type: 'root', version: 1, direction: null, format: '', indent: 0, children: [{ type: 'paragraph', version: 1, direction: null, format: '', indent: 0, textFormat: 0, children: [{ type: 'text', text: 'Gel, birlikte izleyelim.', version: 1, detail: 0, format: 0, mode: 'normal', style: '' }] }] } };
/** An event that is online, by default ten days from now. `more` changes columns. */
function newEvent(title: string, { more = '', question }: More = {}) {
  const id = database(`INSERT INTO events (starts_at, place) VALUES (date_trunc('hour', now()) + interval '10 days', 'Deneme Salonu') RETURNING id`).split('\n')[0];
  database(`INSERT INTO events_locales (title, body, state, _locale, _parent_id) VALUES ('Zz ${title}', '${JSON.stringify(words)}', 'published', 'tr', ${id})`);
  if (more) database(`UPDATE events SET ${more} WHERE id = ${id}`);
  if (question) database(`INSERT INTO events_questions (_order, _parent_id, id, kind, required, visible) VALUES (1, ${id}, 'q${id}', 'text', true, true); INSERT INTO events_questions_locales (label, _locale, _parent_id) VALUES ('${question}', 'tr', 'q${id}')`);
  return id;
}
const open = (page: Page, id: string) => page.goto(`${site}/tr/etkinlik/${id}`);
const guest = () => `misafir-${Math.random().toString(36).slice(2, 10)}@example.com`;
async function join(page: Page, id: string, { name = 'Zeki Misafir', email = guest(), places = '' } = {}) {
  await open(page, id);
  await page.getByLabel('Ad soyad').fill(name);
  await page.getByLabel('E-posta').fill(email);
  if (places) await pick(page.locator('#kayit'), 'places', places);
  const before = mailCount();
  await page.locator('#kayit form button').last().click();
  return { email, before };
}
const states = (event: string) => database(`SELECT string_agg(state || ':' || places, ',' ORDER BY id) FROM event_registrations WHERE event_id = ${event}`);
const board = async (browser: Browser, user?: typeof secondBoardUser | typeof seedEditor) => {
  const page = await visitor(browser);
  await signIn(page, user);
  return page;
};

test.afterAll(() => {
  database(`UPDATE news SET event_id = NULL WHERE event_id IN (SELECT _parent_id FROM events_locales WHERE title LIKE 'Zz %');
    DELETE FROM sent_messages WHERE message LIKE 'event%' AND (subject LIKE '%Zz %' OR email LIKE 'misafir-%'); DELETE FROM event_registrations WHERE event_id IN (SELECT _parent_id FROM events_locales WHERE title LIKE 'Zz %');
    DELETE FROM events WHERE id IN (SELECT _parent_id FROM events_locales WHERE title LIKE 'Zz %')`);
});

test('a guest registers, gets a code for this event only, and cancels', async ({ page, browser }) => {
  const id = newEvent('Misafir gecesi', { more: 'capacity = 10', question: 'Alerjin var mı?' });
  await open(page, id);
  await expect(page).toHaveURL(`${site}/tr/etkinlik/${id}-zz-misafir-gecesi`);
  await expect(page.getByText('Gel, birlikte izleyelim.')).toBeVisible();
  await page.locator('#kayit form button').last().click();
  await expect(page.getByLabel('Ad soyad')).toBeFocused(); // the first mistake
  expect(states(id)).toBe('');

  const email = guest();
  await page.getByLabel('Ad soyad').fill('Zeki Misafir');
  await page.getByLabel('E-posta').fill(email);
  await page.getByLabel('Alerjin var mı?').fill('Fındık');
  await pick(page.locator('#kayit'), 'places', '3');
  const before = mailCount();
  await page.locator('#kayit form button').last().click();
  await expect(page.getByRole('status')).toContainText(email);
  expect(states(id)).toBe('registered:3');

  const { link, subject } = await lastMail(email, before);
  expect(subject).toContain('Zz Misafir gecesi');
  const other = await visitor(browser); // another device: the link is enough
  await other.goto(link);
  await expect(other.getByRole('img', { name: 'Kapıda bu kodu göster.' })).toBeVisible();
  await expect(other.getByText('Zeki Misafir')).toBeVisible();
  const first = link.split('/').at(-1)!;
  expect((await other.request.get(`${site}/tr/kayit/${Number(first.split('-')[0]) + 1}-${first.slice(first.indexOf('-') + 1)}`)).status()).toBe(404);

  await other.getByText('Gelemiyorum').click();
  await other.getByRole('button', { name: 'Kaydımı iptal et' }).click();
  await expect(other.getByRole('heading', { name: 'Kaydın iptal edildi' })).toBeVisible();
  await expect(other.getByRole('img', { name: 'Kapıda bu kodu göster.' })).toHaveCount(0);
  expect(states(id)).toBe('cancelled:3');
  expect((await lastMail(email, before + 1)).subject).toContain('iptal');
});

test('the last place is never given twice, and the board moves someone up', async ({ browser }) => {
  const id = newEvent('Son yer', { more: 'capacity = 1, per_person = 1' });
  const pages = await Promise.all(Array.from({ length: 5 }, () => visitor(browser)));
  const sent = await Promise.all(pages.map((page, i) => join(page, id, { name: `Yarış ${i + 1}` })));
  for (const page of pages) await expect(page.getByRole('status')).toBeVisible();
  expect(states(id).split(',').sort()).toEqual(['registered:1', ...Array.from({ length: 4 }, () => 'waiting:1')]);

  // With a place free again, someone new still comes after the people who wait.
  const page = await board(browser, secondBoardUser);
  await page.goto(`${portal}/etkinlikler/${id}`);
  const waiting = page.getByRole('listitem').filter({ hasText: 'Yedek listede' }).first();
  const name = (await waiting.getByText(/Yarış \d/).first().textContent())!;
  await waiting.getByRole('button', { name: 'Yer ver' }).click();
  await expect(waiting.getByText('Yeterli boş yer yok.')).toBeVisible();
  const taken = page.getByRole('listitem').filter({ hasText: 'Kayıtlı' });
  await taken.getByText('Kaydı iptal et').click();
  await taken.getByRole('button', { name: 'Evet, iptal et' }).click();
  await expect(taken).toHaveCount(0);
  await join(pages[0], id, { name: 'Yeni Gelen' });
  await expect(pages[0].getByRole('status')).toContainText('Yedek listedesin');

  const before = mailCount();
  await page.getByRole('listitem').filter({ hasText: name }).getByRole('button', { name: 'Yer ver' }).click();
  await expect(taken).toContainText(name);
  expect((await lastMail(sent[Number(/\d/.exec(name)![0]) - 1].email, before)).subject).toContain('yerin ayrıldı');
  expect(database(`SELECT string_agg(DISTINCT action::text, ',' ORDER BY action::text) FROM log_entries WHERE action IN ('place-given', 'registration-cancelled')`)).toBe('place-given,registration-cancelled');
});

test('a member types nothing and uses the one code of the card', async ({ page }) => {
  const id = newEvent('Üye gecesi', { more: 'members_only = true' });
  await open(page, id);
  await expect(page.locator('#kayit form')).toHaveCount(0);
  await expect(page.locator('#kayit').getByRole('link', { name: 'Giriş yap' })).toBeVisible();

  const { id: member, email } = newMember();
  await enter(page, email);
  await open(page, id);
  await expect(page.getByText('Giriş Denemesi olarak kaydoluyorsun.')).toBeVisible();
  await expect(page.getByLabel('E-posta')).toHaveCount(0);
  await page.locator('#kayit').getByRole('button', { name: 'Kaydol' }).click();
  await expect(page).toHaveURL(/\/tr\/kayit\/\d+-/);
  const own = page.url();
  const drawn = await page.getByRole('img', { name: 'Kapıda bu kodu göster.' }).locator('path').getAttribute('d');
  await page.goto(`${site}/tr/uyem/etkinlikler`);
  await expect(page.getByRole('link', { name: 'Zz Üye gecesi' })).toBeVisible();
  await page.goto(`${site}/tr/uyem/kart`);
  expect(await page.locator('main svg path').evaluateAll((paths) => paths.map((path) => path.getAttribute('d')))).toContain(drawn);
  await open(page, id);
  await expect(page.getByRole('link', { name: 'Kaydımı aç' })).toBeVisible(); // no second time
  expect(database(`SELECT count(*) FROM event_registrations WHERE event_id = ${id} AND member_id = ${member}`)).toBe('1');

  await page.context().clearCookies(); // the link alone does not show the card of a member
  await page.goto(own);
  await expect(page).toHaveURL(`${site}/tr/giris`);
});

test('the server refuses a member whose year is over, also with a form that was still open', async ({ page }) => {
  const [closed, everyone] = [newEvent('Yalnız üyeler', { more: 'members_only = true' }), newEvent('Herkese açık')];
  const { id: member, email } = newMember();
  await enter(page, email);
  await open(page, closed);
  database(`UPDATE members SET valid_until = now() - interval '2 days' WHERE id = ${member}`);
  await page.locator('#kayit').getByRole('button', { name: 'Kaydol' }).click();
  await expect(page.locator('#kayit').getByText('Üyeliğin şu an aktif değil')).toBeVisible();
  expect(states(closed)).toBe('');
  await open(page, closed);
  await expect(page.locator('#kayit form')).toHaveCount(0);

  await open(page, everyone); // what is open to a guest is open to them too, with a code for this evening
  await page.locator('#kayit').getByRole('button', { name: 'Kaydol' }).click();
  await expect(page.getByRole('img', { name: 'Kapıda bu kodu göster.' })).toBeVisible();
  expect(states(everyone)).toBe('registered:1');
});

test('the same address twice stays one registration and learns nothing', async ({ page }) => {
  const id = newEvent('Bir kez');
  const { email } = await join(page, id, { places: '2' });
  const first = await page.getByRole('status').textContent();
  const { before } = await join(page, id, { email, places: '4' });
  await expect(page.getByRole('status')).toHaveText(first!);
  expect(states(id)).toBe('registered:2');
  await lastMail(email, before); // the mail once more
});

test('a paid event shows how to pay, and the board marks it by hand', async ({ page, browser }) => {
  const id = newEvent('Yemek', { more: 'price = 12.5', question: '=Masa' });
  await open(page, id);
  await page.getByLabel('=Masa').fill('=1+1');
  await page.getByLabel('Ad soyad').fill('Paralı Misafir');
  const email = guest();
  await page.getByLabel('E-posta').fill(email);
  await pick(page.locator('#kayit'), 'places', '2');
  const before = mailCount();
  await page.locator('#kayit form button').last().click();
  const { link, text } = await lastMail(email, before);
  expect(text).toMatch(/25/);
  database(`UPDATE events SET price = 99 WHERE id = ${id}`); // not for who is already in
  await page.goto(link);
  await expect(page.getByText(/\+\+\+200\//).first()).toBeVisible();
  await expect(page.getByText('25 €').first()).toBeVisible();

  const office = await board(browser, secondBoardUser);
  await office.goto(`${portal}/etkinlikler`);
  await office.getByRole('link', { name: 'Zz Yemek' }).click();
  await office.getByRole('button', { name: 'Ödendi', exact: true }).click();
  await expect(office.getByRole('button', { name: 'Ödemeyi geri al' })).toBeVisible();
  const [download] = await Promise.all([office.waitForEvent('download'), office.getByRole('link', { name: 'Excel için indir' }).click()]);
  const file = readFileSync(await download.path(), 'utf8');
  expect(file).toContain('"Paralı Misafir"');
  expect(file).toContain(`"'=1+1"`);
  expect(database(`SELECT details FROM log_entries WHERE action = 'exported' ORDER BY id DESC LIMIT 1`)).toBe('1 kayıt');
  await page.reload();
  await expect(page.getByText('Ödemeni aldık.')).toBeVisible();
  await expect(page.getByText(/\+\+\+200\//)).toHaveCount(0);
});

test('an editor writes events but never sees who comes', async ({ browser }) => {
  const id = newEvent('Gizli liste');
  const page = await board(browser, seedEditor);
  await page.goto(`${portal}/cms/collections/events/${id}`);
  await expect(page.getByLabel('Başlık').first()).toHaveValue('Zz Gizli liste');
  for (const path of ['/etkinlikler', `/etkinlikler/${id}`]) {
    await page.goto(`${portal}${path}`);
    await expect(page.getByRole('heading', { name: 'Etkinlik kayıtları' })).toHaveCount(0);
  }
  const answer = await page.request.get(`${portal}/etkinlikler/${id}/csv`, { maxRedirects: 0 });
  expect(answer.headers()['content-type'] ?? '').not.toContain('csv');
  expect([401, 403, 404]).toContain((await page.request.get(`${portal}/api/event-registrations`)).status());
});

test('an event is made in the CMS, shows at once, and stays as long as people are on its list', async ({ page, browser }) => {
  const office = await board(browser);
  const [api, headers] = [`${portal}/api/events`, { origin: portal }];
  const startsAt = new Date(Date.now() + 20 * 86_400_000).toISOString();
  const save = (data: object) => office.request.post(`${api}?locale=tr`, { headers, data: { title: 'Zz Yeni', startsAt, place: 'Lokal', perPerson: 4, body: words, ...data } });
  expect((await save({ capacity: 0 })).status()).toBe(400);
  expect((await save({ cancelUntil: new Date(Date.now() + 21 * 86_400_000).toISOString() })).status()).toBe(400);
  const { doc } = await (await save({})).json();
  expect((await open(page, doc.id))!.status()).toBe(404); // a draft

  await office.goto(`${portal}/cms/collections/events/${doc.id}`);
  const [preview] = await Promise.all([office.waitForEvent('popup'), office.locator('#preview-button, .preview-btn').first().click()]);
  await expect(preview.getByRole('heading', { level: 1 })).toHaveText('Zz Yeni');
  await office.locator('#field-state .rs__control').click();
  await office.locator('.rs__option', { hasText: 'Yayında' }).click();
  await office.getByRole('button', { name: 'Kaydet' }).click();
  await expect.poll(async () => (await open(page, doc.id))!.status()).toBe(200);
  await page.goto(`${site}/tr/etkinlikler`);
  await expect(page.getByRole('link', { name: 'Zz Yeni' })).toBeVisible();
  await page.goto(`${site}/nl/etkinlikler`); // not translated: still on the list
  await expect(page.getByRole('link', { name: 'Zz Yeni' })).toBeVisible();

  await join(page, String(doc.id));
  await expect(page.getByRole('status')).toBeVisible();
  const refused = await office.request.delete(`${api}/${doc.id}`, { headers });
  expect(refused.status()).toBe(400);
  expect(await refused.text()).toContain('silinemez');

  const news = database(`SELECT n.id FROM news n JOIN news_locales l ON l._parent_id = n.id AND l._locale = 'tr' AND l.state = 'published' ORDER BY n.id LIMIT 1`);
  expect((await office.request.patch(`${portal}/api/news/${news}?locale=tr`, { headers, data: { event: doc.id } })).status()).toBe(200);
  await expect.poll(async () => { await page.goto(`${site}/tr/haber/${news}`); return page.locator('article').getByRole('link', { name: 'Zz Yeni' }).count(); }).toBe(1);
});

test('who is registered hears the new time of the match once', async ({ page, browser }) => {
  const match = database(`INSERT INTO matches (title, sport, kickoff, home, away, competition) VALUES ('Zz maç', 'football', now() + interval '10 days', 'Fenerbahçe', 'Zzspor', 'Süper Lig') RETURNING id`).split('\n')[0];
  database(`INSERT INTO tasks (title, link, due_on, area) VALUES ('Maç saati değişti: Fenerbahçe - Zzspor', '/maclar/${match}', now(), 'tickets')`);
  const { email } = await join(page, newEvent('Maç gecesi', { more: `match_id = ${match}` }));
  await expect(page.getByRole('status')).toBeVisible();
  await expect(page.getByText('Zzspor').first()).toBeVisible();
  const office = await board(browser);
  await office.goto(`${portal}/maclar/${match}`);
  const before = mailCount();
  await office.getByRole('button', { name: 'Kayıtlı olanlara gönder' }).click();
  await expect(office.getByText('1 kayıt için mesaj hazırlandı.')).toBeVisible();
  expect((await lastMail(email, before)).text).toContain('Zzspor');
  await office.getByRole('button', { name: 'Kayıtlı olanlara gönder' }).click();
  await expect(office.getByText('Herkes bu saati zaten biliyor.')).toBeVisible();
  database(`DELETE FROM tasks WHERE link = '/maclar/${match}'; DELETE FROM sent_messages WHERE email = '${email}'; DELETE FROM matches WHERE id = ${match}`);
});

test('drafts, past and closed events take nobody', async ({ page }) => {
  const [draft, past, closed] = [newEvent('Taslak'), newEvent('Eski', { more: `starts_at = now() - interval '3 days'` }), newEvent('Kayıtsız', { more: 'registration = false' })];
  database(`UPDATE events_locales SET state = 'draft' WHERE _parent_id = ${draft}`);
  expect((await open(page, draft))!.status()).toBe(404);
  await open(page, past);
  await expect(page.locator('#kayit')).toHaveText('Bu etkinlik için kayıt kapandı.');
  await open(page, closed);
  await expect(page.locator('#kayit')).toHaveCount(0);
});

test('answers of a guest go after 30 days, who it was 24 months after the last event', async ({ page }) => {
  const id = newEvent('Unutulan', { question: 'Not' });
  await open(page, id);
  await page.getByLabel('Not').fill('Gizli');
  const email = guest();
  await page.getByLabel('Ad soyad').fill('Kısa Süreli');
  await page.getByLabel('E-posta').fill(email);
  await page.locator('#kayit form button').last().click();
  await expect(page.getByRole('status')).toBeVisible();
  const hourly = async () => expect((await page.request.get(`${portal}/api/hourly`, { headers: { authorization: 'Bearer only-for-tests' } })).status()).toBe(204);
  const kept = () => database(`SELECT name || ':' || coalesce(email, '-') || ':' || (SELECT count(*) FROM event_registrations_answers a WHERE a._parent_id = r.id) || ':' || (SELECT count(*) FROM sent_messages WHERE email = '${email}') FROM event_registrations r WHERE event_id = ${id}`);
  database(`UPDATE events SET starts_at = now() - interval '29 days' WHERE id = ${id}`);
  await hourly();
  expect(kept()).toBe(`Kısa Süreli:${email}:1:1`);
  database(`UPDATE events SET starts_at = now() - interval '31 days' WHERE id = ${id}`);
  await hourly();
  expect(kept()).toBe(`Kısa Süreli:${email}:0:0`);

  // Old enough to go, but the same guest was at a later event.
  database(`UPDATE events SET starts_at = now() - interval '25 months' WHERE id = ${id}`);
  const later = newEvent('Sonraki');
  database(`INSERT INTO event_registrations (event_id, name, email, language, places, state, amount, code) VALUES (${later}, 'Kısa Süreli', '${email}', 'tr', 1, 'registered', 0, 'later-${later}')`);
  database(`UPDATE events SET starts_at = now() - interval '23 months' WHERE id = ${later}`);
  await hourly();
  expect(kept()).toBe(`Kısa Süreli:${email}:0:0`);
  database(`UPDATE events SET starts_at = now() - interval '25 months' WHERE id = ${later}`);
  await hourly();
  expect(kept()).toBe('Misafir:-:0:0');
  expect(database(`SELECT name || ':' || places FROM event_registrations WHERE event_id = ${later}`)).toBe('Misafir:1');
});
