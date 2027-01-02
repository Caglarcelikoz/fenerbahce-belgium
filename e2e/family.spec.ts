import { type Browser, expect, type Page, test } from '@playwright/test';
import { enter, newMember, site, visitor } from './member';
import { choose, database, lastMail, mailCount, portal, signIn } from './portal';

// Every member here has a surname that begins with "Zz", so the clean-up finds them all.

const member = (first: string, last: string, more = '') => newMember(`first_name = '${first}', last_name = '${last}', phone = '+32 499 12 34 5${first.length}'${more && `, ${more}`}`);
/** Under 18, without an account. */
function newChild(first: string, last: string, more = '') {
  const { id } = member(first, last, `fee_type = 'child', account_status = 'none', email = NULL, valid_until = NULL, birth_date = now() - interval '10 years'${more && `, ${more}`}`);
  return id;
}
const numberOf = (id: string) => database(`SELECT 'BFBD' || member_number FROM members WHERE id = ${id}`);
const link = (one: string, other: string, kind = 'adult') => database(`INSERT INTO family_links (member_id, relative_id, kind, state) VALUES (${one}, ${other}, '${kind}', 'linked') RETURNING id`).split('\n')[0];
const states = (id: string) => database(`SELECT coalesce(string_agg(state::text, ',' ORDER BY id), '') FROM family_links WHERE member_id = ${id} OR relative_id = ${id}`);
const logged = (action: string, id: string) => Number(database(`SELECT count(*) FROM log_entries WHERE action = '${action}' AND record = '${id}'`));
const event = (title: string, more = '') => {
  const id = database(`INSERT INTO events (starts_at, place) VALUES (now() + interval '9 days', 'Deneme Salonu') RETURNING id`).split('\n')[0];
  database(`INSERT INTO events_locales (title, state, _locale, _parent_id) VALUES ('Zz ${title}', 'published', 'tr', ${id})`);
  if (more) database(`UPDATE events SET ${more} WHERE id = ${id}`);
  return id;
};
async function signedIn(browser: Browser, email: string) {
  const page = await visitor(browser);
  await enter(page, email);
  return page;
}
const family = (page: Page) => page.goto(`${site}/tr/uyem/aile`);
const card = (page: Page, name: string) => page.getByRole('main').getByRole('listitem').filter({ hasText: name });
async function invite(page: Page, number: string, surname: string) {
  await page.getByLabel('Üye numarası').fill(number);
  await page.getByLabel('Soyadı').fill(surname);
  await page.getByRole('button', { name: 'Davet gönder' }).click();
}
const SAME = 'Bilgiler doğruysa davet gönderildi. Kabul edilince burada görünür.';

test.afterAll(() => {
  const mine = `(SELECT id FROM members WHERE last_name LIKE 'Zz%')`;
  database(`DELETE FROM sent_messages WHERE member_id IN ${mine}; DELETE FROM event_registrations WHERE member_id IN ${mine} OR event_id IN (SELECT _parent_id FROM events_locales WHERE title LIKE 'Zz %');
    DELETE FROM events WHERE id IN (SELECT _parent_id FROM events_locales WHERE title LIKE 'Zz %'); DELETE FROM family_links WHERE member_id IN ${mine} OR relative_id IN ${mine}; DELETE FROM tasks WHERE title LIKE '18 yaşına%';
    DELETE FROM payments WHERE member_id IN ${mine}; DELETE FROM member_sessions WHERE member_id IN ${mine}; DELETE FROM activation_links WHERE member_id IN ${mine}; DELETE FROM membership_periods WHERE member_id IN ${mine}; DELETE FROM members WHERE last_name LIKE 'Zz%'`);
});

test('an adult invites another: the answer tells nothing, and only a yes links them', async ({ browser }) => {
  const [ali, oya] = [member('Ali', 'Zzyılmaz'), member('Oya', 'Zzyılmaz')];
  const page = await signedIn(browser, ali.email);
  await family(page);
  await page.getByRole('button', { name: 'Davet gönder' }).click();
  await expect(page.getByLabel('Üye numarası')).toBeFocused();

  const before = mailCount();
  for (const [number, surname] of [['BFBD9999999', 'Zzyılmaz'], [numberOf(oya.id), 'Başka'], [numberOf(ali.id), 'Zzyılmaz'], ['abc', 'Zzyılmaz']]) {
    await invite(page, number, surname);
    await expect(page.getByText(SAME)).toBeVisible();
    await expect(page.getByLabel('Soyadı')).toHaveValue('');
  }
  expect(states(oya.id)).toBe('');
  await invite(page, numberOf(oya.id).toLowerCase(), 'ZZYILMAZ');
  await expect(page.getByText(SAME)).toBeVisible();
  const mail = await lastMail(oya.email, before);
  expect(mail.subject).toBe('Ali Zzyılmaz seni ailesine eklemek istiyor');
  await expect(card(page, 'Oya')).toHaveCount(0);

  const other = await signedIn(browser, oya.email);
  await other.getByRole('link', { name: 'Daveti aç' }).click();
  await expect(other.getByRole('heading', { name: 'Ali Zzyılmaz seni ailesine eklemek istiyor' })).toBeVisible();
  await other.getByRole('button', { name: 'Kabul et' }).click();
  await expect(card(other, 'Ali Zzyılmaz')).toContainText(numberOf(ali.id));
  await expect(card(other, 'Ali Zzyılmaz')).toContainText('Aktif');
  expect(logged('family-joined', oya.id)).toBe(1);

  // They see each other, and nothing more than agreed (F4).
  await family(page);
  await expect(card(page, 'Oya Zzyılmaz')).toBeVisible();
  const html = await page.content();
  for (const secret of [oya.email, '+32 499']) expect(html).not.toContain(secret);
  await expect(card(page, 'Oya').getByRole('link')).toHaveCount(0); // no card, and nothing to pay
  for (const path of [`aile/${oya.id}`, `aile/${oya.id}/durum`]) expect((await page.request.get(`${site}/tr/uyem/${path}`)).status()).toBe(404);

  // Either one leaves at once.
  await card(other, 'Ali').getByText('Ailemden çıkar').click();
  await other.getByRole('button', { name: /^Evet, çıkar/ }).click();
  await expect(card(other, 'Ali')).toHaveCount(0);
  await family(page);
  await expect(card(page, 'Oya')).toHaveCount(0);
  expect(logged('family-left', oya.id)).toBe(1);
});

test('who said no is not asked again, two who ask each other are linked, and trying out names stops', async ({ browser }) => {
  const [ece, can] = [member('Ece', 'Zzkaya'), member('Can', 'Zzdemir')];
  const [page, other] = [await signedIn(browser, ece.email), await signedIn(browser, can.email)];
  await family(page);
  await invite(page, numberOf(can.id), 'Zzdemir');
  await expect(page.getByText(SAME)).toBeVisible();
  await family(other);
  await other.getByRole('button', { name: 'Reddet' }).click();
  await expect(other.getByRole('button', { name: 'Reddet' })).toHaveCount(0);
  const before = mailCount();
  await invite(page, numberOf(can.id), 'Zzdemir');
  await expect(page.getByText(SAME)).toBeVisible();
  await expect(page.getByLabel('Soyadı')).toHaveValue('');
  expect(mailCount()).toBe(before);

  database(`DELETE FROM family_links WHERE member_id = ${ece.id}`);
  await invite(page, numberOf(can.id), 'Zzdemir');
  await expect(page.getByLabel('Soyadı')).toHaveValue('');
  await family(other);
  await invite(other, numberOf(ece.id), 'Zzkaya');
  await expect(other.getByLabel('Soyadı')).toHaveValue('');
  await family(other);
  await expect(card(other, 'Ece Zzkaya')).toBeVisible();

  database(`INSERT INTO family_links (member_id, kind, state) SELECT ${ece.id}, 'adult', 'missed' FROM generate_series(1, 9)`);
  await family(page);
  await invite(page, 'BFBD1', 'Yanlış');
  await expect(page.getByText('Bugün çok fazla deneme yaptın.')).toBeVisible();
});

test('a parent shows the card of a child and keeps its data, until the 18th birthday', async ({ browser, page: board }) => {
  const parent = member('Filiz', 'Zzçelik');
  const [child, stranger] = [newChild('Efe', 'Zzçelik'), newChild('Nil', 'Zzbaşka')];
  link(parent.id, child, 'child');
  const page = await signedIn(browser, parent.email);
  await family(page);
  await expect(card(page, 'Efe Zzçelik')).toContainText('Çocuk');
  await expect(card(page, 'Efe').getByText('Ailemden çıkar')).toHaveCount(0);
  await card(page, 'Efe').getByRole('link', { name: /Kartı ve bilgileri/ }).click();
  await expect(page.getByRole('img', { name: 'QR kodum' })).toBeVisible();
  await expect(page.getByRole('status').first()).toContainText('Aktif');
  await page.getByLabel('Telefon').fill('0470 11 22 33');
  await page.getByLabel('Sokak ve numara').fill('Deneme Sokak 5');
  await page.getByLabel('Posta kodu').fill('9000');
  await page.getByLabel('Şehir').fill('Gent');
  await page.getByRole('button', { name: 'Kaydet' }).click();
  await expect(page.getByText('Bilgilerin kaydedildi.')).toBeVisible();
  expect(database(`SELECT city FROM members WHERE id = ${child}`)).toBe('GENT');
  expect(database(`SELECT address IS NULL FROM members WHERE id = ${parent.id}`)).toBe('t');
  expect(logged('changed-by-parent', child)).toBe(1);

  // The server decides for whom, whatever the page sends.
  expect((await page.request.get(`${site}/tr/uyem/aile/${stranger}`)).status()).toBe(404);
  let changed = false;
  await page.route('**/uyem/aile/*', async (route) => {
    const data = route.request().postData();
    const other = data?.replace(new RegExp(`(name="[^"]*child"\\r\\n\\r\\n)${child}`), `$1${stranger}`);
    changed ||= other !== data;
    await route.continue(other ? { postData: other } : {});
  });
  await page.getByRole('button', { name: 'Kaydet' }).click();
  await expect.poll(() => changed).toBe(true);
  await expect(page.getByText('Bilgilerin kaydedildi.')).toHaveCount(0);
  expect(database(`SELECT address IS NULL FROM members WHERE id = ${stranger}`)).toBe('t');
  await page.unroute('**/uyem/aile/*');

  database(`UPDATE members SET birth_date = now() - interval '18 years 1 day' WHERE id = ${child}`);
  expect((await page.request.get(`${site}/tr/uyem/aile/${child}`)).status()).toBe(404);
  await family(page);
  await expect(card(page, 'Efe')).toHaveCount(0);
  const hourly = async () => expect((await page.request.get(`${portal}/api/hourly`, { headers: { authorization: 'Bearer only-for-tests' } })).status()).toBe(204);
  await hourly();
  await hourly();
  expect(states(child)).toBe('');
  expect(database(`SELECT count(*) FROM tasks WHERE link = '/uyeler/${child}'`)).toBe('1');
  await signIn(board);
  await board.goto(`${portal}/uyeler/${child}`);
  await expect(board.getByText('18 yaşına giren üye')).toBeVisible();
  await board.getByRole('button', { name: 'Tamamlandı' }).click();
  await expect(board.getByText('18 yaşına giren üye')).toHaveCount(0);
});

test('someone pays for a family member without seeing what was paid before', async ({ browser }) => {
  const [ayla, cem] = [member('Ayla', 'Zzöz'), member('Cem', 'Zzöz', `valid_until = now() - interval '3 days'`)];
  link(ayla.id, cem.id);
  database(`INSERT INTO payments (member_id, paid_on, amount, support, expected, method, fee_type, confirmed_on) VALUES (${cem.id}, now(), 20, 0, 80, 'cash', 'standard', now())`);
  const page = await signedIn(browser, ayla.email);
  await family(page);
  await expect(card(page, 'Cem')).toContainText('Sona erdi');
  await card(page, 'Cem').getByRole('link', { name: /Aidatını öde/ }).click();
  await expect(page).toHaveURL(/\/tr\/odeme\//);
  await expect(page.getByText('60 €').first()).toBeVisible();
  await expect(page.getByText('20 €')).toHaveCount(0);
  const own = await signedIn(browser, cem.email);
  await own.goto(page.url());
  await expect(own.getByText('20 €')).toBeVisible();
});

test('a family registers in one go: each their own registration, and each under the rules of the event', async ({ browser }) => {
  const [anne, baba] = [member('Anne', 'Zzaydın'), member('Baba', 'Zzaydın', `valid_until = now() - interval '5 days'`)];
  const child = newChild('Mini', 'Zzaydın');
  link(anne.id, baba.id);
  link(anne.id, child, 'child');
  const [open, closed] = [event('Aile günü', 'capacity = 10'), event('Üyelere özel', 'members_only = true')];
  const page = await signedIn(browser, anne.email);
  const list = (id: string) => database(`SELECT string_agg(name || ':' || places || ':' || state || ':' || coalesce(registered_by_id::text, '-'), ',' ORDER BY id) FROM event_registrations WHERE event_id = ${id}`);

  await page.goto(`${site}/tr/etkinlik/${open}`);
  await page.getByLabel('Baba Zzaydın').check();
  await page.getByLabel('Mini Zzaydın').check();
  const before = mailCount();
  await page.locator('#kayit form button').last().click();
  await expect(page).toHaveURL(`${site}/tr/uyem/etkinlikler`);
  expect(list(open)).toBe(`Anne Zzaydın:1:registered:-,Baba Zzaydın:1:registered:${anne.id},Mini Zzaydın:1:registered:${anne.id}`);
  await lastMail(baba.email, before); // has an account, so gets it himself
  await expect.poll(() => database(`SELECT count(*) FROM sent_messages WHERE member_id = ${child} AND email = '${anne.email}'`)).toBe('1');
  const row = (name: string) => page.getByRole('main').getByRole('listitem').filter({ hasText: name });
  await row('Mini').getByRole('link').click();
  await expect(page.getByRole('img', { name: 'Kapıda bu kodu göster.' })).toBeVisible();
  await page.goto(`${site}/tr/uyem/etkinlikler`);
  await row('Baba').getByRole('link').click();
  await expect(page).toHaveURL(/\/tr\/kayit\//);
  await expect(page.getByText('Baba Zzaydın')).toBeVisible();
  await expect(page.getByRole('img', { name: 'Kapıda bu kodu göster.' })).toHaveCount(0); // his code is his alone
  const address = page.url();
  database(`DELETE FROM family_links WHERE relative_id = ${baba.id}`);
  await page.goto(address);
  await expect(page).not.toHaveURL(address);

  // Members only: a lapsed adult cannot come along, whatever the page sends. Who is on the list already can still add the family.
  link(anne.id, baba.id);
  database(`INSERT INTO event_registrations (event_id, member_id, name, language, places, state, amount, code) VALUES (${closed}, ${anne.id}, 'Anne Zzaydın', 'tr', 1, 'registered', 0, 'zz-${closed}')`);
  await page.goto(`${site}/tr/etkinlik/${closed}`);
  await expect(page.getByLabel(/Baba Zzaydın/)).toBeDisabled();
  await page.locator('#kayit form button').last().click();
  await expect(page.getByText('En az bir kişi seç.')).toBeVisible();
  await page.getByLabel('Mini Zzaydın').check();
  await page.route('**/etkinlik/*', async (route) => {
    const data = route.request().postData();
    await (data ? route.continue({ postData: data.replace(new RegExp(`(name="[^"]*family"\\r\\n\\r\\n)${child}`), `$1${child},${baba.id}`) }) : route.continue());
  });
  await page.locator('#kayit form button').last().click();
  await expect(page.getByText('Üyeliğin şu an aktif değil')).toBeVisible();
  expect(list(closed)).toBe('Anne Zzaydın:1:registered:-');
  await page.unroute('**/etkinlik/*');
  await page.locator('#kayit form button').last().click();
  await expect(page).toHaveURL(`${site}/tr/uyem/etkinlikler`);
  expect(list(closed)).toBe(`Anne Zzaydın:1:registered:-,Mini Zzaydın:1:registered:${anne.id}`);
});

test('a family that does not fit goes on the waiting list together', async ({ browser }) => {
  const parent = member('Lale', 'Zzdar');
  link(parent.id, newChild('Bir', 'Zzdar'), 'child');
  const id = event('Küçük salon', 'capacity = 1');
  const page = await signedIn(browser, parent.email);
  await page.goto(`${site}/tr/etkinlik/${id}`);
  await page.getByLabel('Bir Zzdar').check();
  await page.locator('#kayit form button').last().click();
  await expect(page).toHaveURL(`${site}/tr/uyem/etkinlikler`);
  expect(database(`SELECT string_agg(state::text, ',') FROM event_registrations WHERE event_id = ${id}`)).toBe('waiting,waiting');
});

test('the board links adults without asking them and a child to a parent, finds families, and removal ends it', async ({ page }) => {
  const [hale, ufuk] = [member('Hale', 'Zzkurt'), member('Ufuk', 'Zzkurt', `account_status = 'none', email = NULL`)];
  const child = newChild('Su', 'Zzkurt');
  await signIn(page);
  const add = async (number: string) => {
    if (!(await page.getByLabel('Diğer üyenin numarası').isVisible())) await page.getByText('Aile üyesi bağla', { exact: true }).click();
    await page.getByLabel('Diğer üyenin numarası').fill(number);
    await page.getByRole('button', { name: 'Bağla', exact: true }).click();
  };
  await page.goto(`${portal}/uyeler/${hale.id}`);
  await add('BFBD9999999');
  await expect(page.getByText('Bu numarada bir üye yok.')).toBeVisible();
  await add(numberOf(ufuk.id));
  await expect(page.getByText('Ufuk Zzkurt bağlandı.')).toBeVisible();
  expect([logged('family-linked', hale.id), logged('family-linked', ufuk.id)]).toEqual([1, 1]);

  // From the side of the child, the other one is the parent.
  await page.goto(`${portal}/uyeler/${child}`);
  await add(numberOf(hale.id));
  await expect(page.getByText('Annesi veya babası', { exact: true })).toBeVisible();
  expect(database(`SELECT kind FROM family_links WHERE member_id = ${hale.id} AND relative_id = ${child}`)).toBe('child');

  await page.goto(`${portal}/uyeler?ara=Zzkurt`);
  await choose(page, 'Aile', 'Ailesi bağlı');
  await expect(page.getByText('3 üye bulundu.')).toBeVisible();

  await page.goto(`${portal}/uyeler/${hale.id}`);
  await page.locator('summary', { hasText: 'Bağı kaldır' }).first().click();
  await page.getByRole('button', { name: 'Eminim, kaldır' }).first().click();
  await expect(page.getByRole('link', { name: 'Ufuk Zzkurt' })).toHaveCount(0);
  await page.getByText('Üyelikten çıkar', { exact: true }).first().click();
  await page.getByLabel('Neden').fill('Deneme');
  await page.getByRole('button', { name: 'Üyelikten çıkar' }).click();
  await expect(page.getByText('tarihinde üyelikten çıkarıldı.')).toBeVisible();
  expect(states(hale.id)).toBe('');
});
