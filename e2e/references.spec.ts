import { expect, type Page, test } from '@playwright/test';
import { secondBoardUser, seedBoardUser } from '../src/seed/data';
import { addFiles, fillIn } from './apply';
import { database, lastMail, mailCount, pick, portal, signIn } from './portal';

// Invented members of our own, so the other tests keep theirs.
const person = (firstName: string, contact: { email?: string; phone?: string } = {}, more = '') =>
  Number(database(`INSERT INTO members (first_name, last_name, fee_type, account_status, valid_until, email, phone, language, country, province) VALUES ('${firstName}', 'Kefil', 'standard', 'none', now() + interval '${more || '90 days'}', ${contact.email ? `'${contact.email}'` : 'NULL'}, ${contact.phone ? `'${contact.phone}'` : 'NULL'}, 'nl', 'BE', 'BE21') RETURNING id`).split('\n')[0]);

let people: Record<'ayla' | 'bora' | 'cem' | 'admin' | 'old', number>;
test.beforeAll(() => {
  people = {
    ayla: person('Ayla', { email: 'Ayla@Example.com' }), bora: person('Bora', { phone: '0470 33 33 33' }), cem: person('Cemile', { email: 'cemile@example.com' }),
    admin: person('Yönetici', { email: 'kefil-yonetici@example.com' }), old: person('Eski', { email: 'eski@example.com' }, '-9 days'),
  };
  database(`UPDATE board_users SET member_id = ${people.admin} WHERE email = '${seedBoardUser.email}'`);
});
test.afterAll(() => {
  database("UPDATE board_users SET member_id = NULL WHERE member_id IN (SELECT id FROM members WHERE last_name = 'Kefil')");
  database("DELETE FROM applications_answers WHERE _parent_id IN (SELECT id FROM applications WHERE email LIKE 'ref-%')");
  database("DELETE FROM application_references WHERE application_id IN (SELECT id FROM applications WHERE email LIKE 'ref-%')");
  database("DELETE FROM members WHERE last_name = 'Kefil'");
});

async function apply(page: Page, email: string, references: Record<string, string>) {
  await page.goto('/tr/uye-ol');
  await pick(page, 'province', 'BE10');
  await fillIn(page, email, { phone: '0470 99 99 99', ...references });
  await addFiles(page);
  await page.getByRole('button', { name: 'Başvuruyu gönder' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Başvurunu aldık');
  return Number(database(`SELECT id FROM applications WHERE email = '${email}'`));
}
const states = (id: number) => database(`SELECT string_agg(position || ':' || state || ':' || coalesce(member_id::text, '-'), ' ' ORDER BY position, id) FROM application_references WHERE application_id = ${id} AND replaced_at IS NULL`);
const row = (page: Page, name: string) => page.getByRole('listitem').filter({ hasText: name }).filter({ hasText: 'adayın yazdığı' });

test('references are linked, asked and answered', async ({ page, browser }) => {
  const before = mailCount();
  const id = await apply(page, 'ref-bir@example.com', { referenceName0: 'AYLA KEFIL', referenceContact0: 'ayla@example.com', referenceName1: 'Bora Kefil', referenceContact1: '+32 470 33.33.33' });
  expect(states(id)).toBe(`1:asked:${people.ayla} 2:asked:${people.bora}`);

  // In the language of the member, to the address in the register. Opening the link answers nothing.
  const mail = await lastMail('Ayla@Example.com', before);
  expect(mail.subject).toBe('Deniz Başvuran gaf jou op als referentie');
  expect(mail.link).toContain('/nl/referans/');
  const member = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  await member.goto(mail.link);
  await member.reload();
  await expect(member.getByText('Deniz Başvuran wil lid worden')).toBeVisible();
  expect(states(id)).toContain('1:asked');
  const second = await member.context().newPage();
  await second.goto(mail.link);
  await member.getByRole('button', { name: 'Ja, ik ken deze persoon' }).click();
  await expect(member.getByText('Bedankt! We hebben je antwoord.')).toBeVisible();
  expect(states(id)).toContain('1:confirmed');
  await second.getByRole('button', { name: 'Nee, ik ken deze persoon niet' }).click(); // the link worked once
  await expect(second.getByText('Deze link werkt niet meer')).toBeVisible();
  await second.reload();
  await expect(second.getByText('Deze link werkt niet meer')).toBeVisible();
  expect(states(id)).toContain('1:confirmed');

  // Without email: a text for WhatsApp, or a confirmation by hand that says who did it.
  await signIn(page);
  await page.goto(`${portal}/basvurular/${id}`);
  const bora = row(page, 'Bora Kefil');
  await expect(row(page, 'AYLA KEFIL').getByText('Tanıyor')).toBeVisible();
  await expect(bora.getByRole('link', { name: 'WhatsApp’ta aç' })).toHaveAttribute('href', /wa\.me\/32470333333\?text=.*referans/);
  await page.setViewportSize({ width: 390, height: 844 }); // the long link stays on the screen
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  await bora.getByRole('button', { name: 'Telefonla doğruladım' }).click();
  await expect(bora.getByText('Elle doğrulayan: Deneme Yönetici')).toBeVisible();
  await expect(bora.getByRole('button')).toHaveCount(0);
  expect(database("SELECT count(*) FROM sent_messages WHERE status = 'by-hand' AND message = 'referenceRequest'")).toBe('0');
  expect(states(id)).toBe(`1:confirmed:${people.ayla} 2:confirmed:${people.bora}`);
  await page.goto(`${portal}/basvurular`);
  await expect(page.getByText('(2 referanstan 2 onay)')).toBeVisible();

  // Once this person is a member (FB-14), the board still sees who vouched.
  database(`UPDATE applications SET member_id = ${people.cem} WHERE id = ${id}`);
  await page.goto(`${portal}/uyeler/${people.cem}`);
  await expect(page.getByText('Elle doğrulayan: Deneme Yönetici')).toBeVisible();
});

test('the board picks, asks the applicant for someone else, and steps in itself', async ({ page, browser }) => {
  let before = mailCount();
  const id = await apply(page, 'ref-iki@example.com', { referenceName0: 'Ayla Kefil', referenceContact0: 'yanlis@example.com', referenceName1: 'Eski Kefil', referenceContact1: 'eski@example.com' });
  expect(states(id)).toBe('1:open:- 2:open:-');
  await signIn(page);
  await page.goto(`${portal}/basvurular/${id}`);
  const [first, second] = [row(page, 'Ayla Kefil'), row(page, 'Eski Kefil')];
  await expect(second.getByText('Üyeliği aktif değil')).toBeVisible();
  await expect(first.getByText('Senin seçmen gerekiyor')).toBeVisible();
  await first.getByRole('button', { name: 'Evet, bu kişi' }).first().click();
  await expect(first.getByText('Eşleştiren: Deneme Yönetici')).toBeVisible();
  expect(states(id)).toBe(`1:asked:${people.ayla} 2:open:-`);

  // "No" gives the board a task, and nobody else a message.
  const asked = await lastMail('Ayla@Example.com', before);
  const visitor = await (await browser.newContext()).newPage();
  await visitor.goto(asked.link);
  before = mailCount();
  await visitor.getByRole('button', { name: 'Nee, ik ken deze persoon niet' }).click();
  await expect(visitor.getByText('Bedankt!')).toBeVisible();
  expect(database(`SELECT count(*) FROM tasks WHERE link = '/basvurular/${id}' AND title LIKE '%tanımadığını%'`)).toBe('1');
  expect(mailCount()).toBe(before);

  // A Board User takes the place, and can undo it. They cannot be both.
  await page.reload();
  await expect(first.getByText('Tanımıyor')).toBeVisible();
  await first.getByText('Ben referans oluyorum').click();
  await first.getByRole('button', { name: 'Eminim, bu kişiyi tanıyorum' }).click();
  await expect(first.getByText('Yerine geçen: Deneme Yönetici')).toBeVisible();
  await expect(first.getByText('yanlis@example.com')).toBeVisible();
  await expect(second.getByText('Ben referans oluyorum')).toHaveCount(0);
  await first.getByRole('button', { name: 'Geri al' }).click();
  await expect(first.getByText('Tanımıyor')).toBeVisible();
  expect(states(id)).toBe(`1:denied:${people.ayla} 2:open:-`);

  // The form of a page that was opened earlier still reaches the server, which refuses a second place.
  const stale = await page.context().newPage();
  await stale.goto(`${portal}/basvurular/${id}`);
  await row(stale, 'Eski Kefil').getByText('Ben referans oluyorum').click();
  await first.getByText('Ben referans oluyorum').click();
  await first.getByRole('button', { name: 'Eminim, bu kişiyi tanıyorum' }).click();
  await expect(first.getByText('Yerine geçen: Deneme Yönetici')).toBeVisible();
  await row(stale, 'Eski Kefil').getByRole('button', { name: 'Eminim, bu kişiyi tanıyorum' }).click();
  await expect(row(stale, 'Eski Kefil').getByText('Ben referans oluyorum')).toHaveCount(0);
  expect(states(id)).toBe(`1:confirmed:${people.admin} 2:open:-`);

  // Whoever is not in the register can still be accepted by the board, with a second press, and that can be undone.
  await second.getByText('Üye kaydı olmadan kabul et').click();
  await second.getByRole('button', { name: 'Eminim, referansı kabul et' }).click();
  await expect(second.getByText('Üye kaydına bağlı değil. Kabul eden: Deneme Yönetici')).toBeVisible();
  expect(states(id)).toBe(`1:confirmed:${people.admin} 2:confirmed:-`);
  await second.getByRole('button', { name: 'Geri al' }).click();
  await expect(second.getByText('Üyeliği aktif değil')).toBeVisible();
  expect(states(id)).toBe(`1:confirmed:${people.admin} 2:open:-`);

  // The applicant names someone else and learns nothing about who is a member.
  before = mailCount();
  await second.getByRole('button', { name: 'Başka referans iste' }).click();
  await expect(second.getByText('Yeni referans istendi')).toBeVisible();
  const other = await lastMail('ref-iki@example.com', before);
  expect(other.link).toContain('/tr/referans/');
  await visitor.goto(other.link);
  await expect(visitor.getByText('Merhaba Deniz, Eski Kefil yerine')).toBeVisible();
  const send = visitor.getByRole('button', { name: 'Gönder' });
  await send.click();
  await expect(visitor.getByText('Bu alan zorunlu.')).toHaveCount(2);
  await visitor.getByLabel('Ad soyad').fill('Cemile Kefil');
  await visitor.getByLabel('E-posta veya telefon').fill('ref-iki@example.com');
  await send.click();
  await expect(visitor.getByText('Kendini referans gösteremezsin.')).toBeVisible();
  await expect(visitor.getByLabel('Ad soyad')).toHaveValue('Cemile Kefil');
  await visitor.getByLabel('E-posta veya telefon').fill('cemile@example.com');
  before = mailCount();
  await send.click();
  await expect(visitor.getByText('Teşekkürler!')).toBeVisible();
  expect(states(id)).toBe(`1:confirmed:${people.admin} 2:asked:${people.cem}`);
  expect((await lastMail('cemile@example.com', before)).link).toContain('/nl/referans/');
  await page.reload();
  await expect(page.getByText('Eski Kefil, eski@example.com')).toBeVisible();

  // Too late: the link stops, and the board can ask again.
  database(`UPDATE application_references SET link_expires_at = now() - interval '1 minute' WHERE application_id = ${id} AND state = 'asked'`);
  await visitor.goto((await lastMail('cemile@example.com')).link);
  await expect(visitor.getByText('Deze link werkt niet meer')).toBeVisible();
  await page.reload();
  const last = row(page, 'Cemile Kefil');
  await expect(last.getByText('Yanıt gelmedi')).toBeVisible();
  before = mailCount();
  await last.getByRole('button', { name: 'Yeniden sor' }).click();
  await expect(last.getByText('Yanıt bekleniyor')).toBeVisible();
  await visitor.goto((await lastMail('cemile@example.com', before)).link);
  await expect(visitor.getByRole('button', { name: 'Ja, ik ken deze persoon' })).toBeVisible();

  const log = database(`SELECT string_agg(action::text, ' ' ORDER BY id) FROM log_entries WHERE collection = 'applications' AND record = '${id}'`);
  expect(log).toBe('identity-saved reference-linked reference-taken reference-returned reference-taken reference-confirmed reference-returned reference-other reference-asked-again');
  const list = await (await page.request.get(`${portal}/api/application-references?limit=100`, { headers: { origin: portal } })).text();
  expect(list).not.toMatch(/"(link|before)":/);
});

test('the same member cannot be both references, and who may only look gets no buttons', async ({ page }) => {
  // The same person by email and by phone: the applicant typed two contacts, so only the register can tell.
  database(`UPDATE members SET phone = '0470 44 44 44' WHERE id = ${people.cem}`);
  const id = await apply(page, 'ref-uc@example.com', { referenceName0: 'Cemile Kefil', referenceContact0: 'cemile@example.com', referenceName1: 'Cemile Kefil', referenceContact1: '0470 44 44 44' });
  expect(states(id)).toBe(`1:asked:${people.cem} 2:open:-`);
  await signIn(page);
  await page.goto(`${portal}/basvurular/${id}`);
  await expect(page.getByText('Diğer referansla aynı üye')).toBeVisible();
  await expect(page.getByText('Üye kaydı olmadan kabul et')).toHaveCount(0);

  // Without a member record nobody can vouch. The page says so, and where to change it.
  database(`UPDATE board_users SET member_id = NULL WHERE member_id = ${people.admin}`);
  await page.reload();
  await expect(page.getByText('Ben referans oluyorum')).toHaveCount(0);
  await page.getByRole('link', { name: 'Kullanıcılar sayfasında bağla' }).click();
  await expect(page).toHaveURL(`${portal}/sistem/kullanicilar`);

  const levels = database('SELECT coalesce(levels::text, \'\') FROM role_levels');
  try {
    await page.goto(`${portal}/sistem/roller`);
    await pick(page, 'board-member.members', 'view');
    await page.getByRole('button', { name: 'Kaydet' }).click();
    await expect(page.getByText('Kaydedildi')).toBeVisible();
    const role = database(`SELECT role FROM board_users WHERE email = '${secondBoardUser.email}'`);
    if (role === 'board-member') {
      const viewer = await (await page.context().browser()!.newContext()).newPage();
      await signIn(viewer, secondBoardUser);
      await viewer.goto(`${portal}/basvurular/${id}`);
      await expect(viewer.getByText('Diğer referansla aynı üye')).toBeVisible();
      await expect(viewer.getByRole('button', { name: 'Telefonla doğruladım' })).toHaveCount(0);
      await expect(viewer.getByRole('button', { name: 'Başka referans iste' })).toHaveCount(0);
    }
  } finally {
    database(levels ? `UPDATE role_levels SET levels = '${levels}'` : 'UPDATE role_levels SET levels = NULL');
  }
});
