import { expect, type Page, test } from '@playwright/test';
import { newMember, site, visitor } from './member';
import { database, lastMail, mailCount, pick, portal, signIn } from './portal';

/** An existing member without an account, as the import of the old list leaves them. */
function oldMember(more = '') {
  const { id, email } = newMember();
  database(`UPDATE members SET account_status = 'none', email = NULL${more && `, ${more}`} WHERE id = ${id}`);
  return { id, email };
}
const COMPLETE = `phone = '+32470000042', country = 'BE', province = 'BE21', address = 'Deneme 1', postal_code = '2000', city = 'ANTWERPEN', birth_date = '1990-05-19T12:00:00Z', gender = 'male'`;

// The lists in the other tests filter on country and account.
test.afterAll(() => void database(`UPDATE members SET account_status = 'active', country = NULL, province = NULL WHERE first_name = 'Giriş'`));

/** Makes the link in the portal and gives it back from the text for WhatsApp. */
async function makeLink(board: Page, id: string) {
  await board.goto(`${portal}/uyeler/${id}`);
  await board.getByRole('button', { name: 'Hesap bağlantısı hazırla' }).click();
  const whatsapp = board.getByRole('link', { name: 'WhatsApp’ta aç' });
  await expect(whatsapp).toBeVisible();
  const text = new URL((await whatsapp.getAttribute('href'))!).searchParams.get('text')!;
  return { text, link: /http\S+/.exec(text)![0] };
}
async function prove(page: Page, email: string) {
  const before = mailCount();
  await page.getByLabel('E-posta').fill(email);
  await page.getByRole('button', { name: 'Kod gönder' }).click();
  await expect(page.getByText(`${email} adresine bir kod gönderdik.`)).toBeVisible();
  await page.getByLabel('6 haneli kod').fill((await lastMail(email, before)).code);
}
const photo = async (page: Page) => ({ name: 'foto.png', mimeType: 'image/png', buffer: await page.screenshot() });
const open = (page: Page) => page.getByRole('button', { name: 'Hesabımı aç' }).click();

test('a member opens the account with the personal link and fills in only what is missing', async ({ page, browser }) => {
  const { id, email } = oldMember();
  await signIn(page);
  const { link, text } = await makeLink(page, id);
  expect(text).toContain('Merhaba Giriş');
  expect(link).toMatch(/\/tr\/hesap\/[\w-]{43}$/);
  expect(database('SELECT string_agg(link || nonce, $$ $$) FROM activation_links')).not.toContain(link.split('/').pop());
  await page.getByText('QR kodunu göster').click();
  await expect(page.getByRole('img', { name: 'Hesap açma QR kodu' })).toBeVisible();
  await page.getByRole('button', { name: 'Gönderdim' }).click();
  await expect(page.getByText('tarihinde gönderildi.')).toBeVisible();

  const phone = await visitor(browser, { viewport: { width: 375, height: 812 } });
  for (let i = 0; i < 3; i++) expect((await phone.request.get(link)).status()).toBe(200); // WhatsApp makes a preview
  await phone.goto(link);
  await expect(phone.locator('meta[name=referrer]')).toHaveAttribute('content', 'no-referrer');
  await expect(phone.getByText('Denemesi')).toHaveCount(0); // not the surname, and nothing else we have
  await prove(phone, email);
  await expect(phone.getByText('Adım 3 / 3')).toBeVisible();

  // Comes back later: still at the last step. Another browser has to start at the address.
  await phone.reload();
  await expect(phone.getByText('Adım 3 / 3')).toBeVisible();
  const other = await visitor(browser);
  await other.goto(link);
  await expect(other.getByText('Adım 1 / 3')).toBeVisible();

  await open(phone);
  await expect(phone.getByText('Bazı alanları kontrol et.')).toBeVisible();
  await expect(phone.locator('#privacy-problem')).toBeVisible();
  await phone.getByLabel('Doğum tarihi').fill('1990-05-19');
  await pick(phone, 'gender', 'male');
  await phone.getByLabel('Telefon').fill('0470 00 00 42');
  await phone.getByLabel('Sokak ve numara').fill('Deneme 1');
  await phone.getByLabel('Posta kodu').fill('2000');
  await phone.getByLabel('Şehir').fill('Antwerpen');
  await phone.locator('input[type=file]').first().setInputFiles(await photo(phone));
  await phone.getByLabel('Bilgilerimin gizlilik metnindeki').check();
  await open(phone);
  await expect(phone).toHaveURL(`${site}/tr/uyem`);
  await expect(phone.getByRole('heading', { level: 1 })).toHaveText('Merhaba Giriş');

  expect(database(`SELECT account_status, email, phone, city, province, birth_date::date, gender, privacy_accepted_at IS NOT NULL FROM members WHERE id = ${id}`)).toBe(`active|${email}|+32470000042|ANTWERPEN|BE21|1990-05-19|male|t`);
  expect(database(`SELECT count(*) FROM private_files WHERE member_id = ${id} AND kind = 'portrait' AND ready`)).toBe('1');
  const logged = database(`SELECT action, details FROM log_entries WHERE collection = 'members' AND record = '${id}'`);
  expect(logged).toContain('account-opened');
  expect(logged).not.toContain(email);

  // Used up: for everyone, and it leads to the sign-in page.
  await other.reload();
  await expect(other.getByText('Bu bağlantı artık çalışmıyor.')).toBeVisible();
  await expect(other.getByRole('main').getByRole('link', { name: 'Üye girişi' })).toHaveAttribute('href', '/tr/giris');
  await page.reload();
  await expect(page.getByText('Hesap açık')).toBeVisible();
  await expect(page.getByRole('link', { name: 'WhatsApp’ta aç' })).toHaveCount(0);
});

test('a lapsed member with complete data only confirms, and then sees how to pay', async ({ page, browser }) => {
  const { id, email } = oldMember(`${COMPLETE}, valid_until = now() - interval '40 days'`);
  await signIn(page);
  const { link } = await makeLink(page, id);
  const member = await visitor(browser);
  await member.goto(link);
  await prove(member, email);
  await expect(member.getByLabel('Telefon')).toHaveCount(0);
  await expect(member.getByLabel('Sokak ve numara')).toHaveCount(0);
  await member.locator('input[type=file]').first().setInputFiles(await photo(member));
  await member.getByLabel('Bilgilerimin gizlilik metnindeki').check();
  await open(member);
  await expect(member).toHaveURL(`${site}/tr/uyem`);
  await expect(member.getByRole('link', { name: 'Ödeme bilgilerini aç' }).first()).toBeVisible();
});

test('an address of another account is refused, and so are wrong codes', async ({ page, browser }) => {
  const [{ id, email }, taken] = [oldMember(COMPLETE), newMember()];
  await signIn(page);
  const { link } = await makeLink(page, id);
  const member = await visitor(browser);
  await member.goto(link);
  await prove(member, taken.email);
  await expect(member.getByText('Bu adres başka bir üye hesabında kullanılıyor.')).toBeVisible();
  await member.getByRole('button', { name: 'Başka adres yaz' }).click();
  await expect(member.getByText('Adım 1 / 3')).toBeVisible();

  const before = mailCount();
  await member.getByLabel('E-posta').fill(email);
  await member.getByRole('button', { name: 'Kod gönder' }).click();
  const { code } = await lastMail(email, before);
  await member.getByLabel('6 haneli kod').fill(code === '000000' ? '000001' : '000000');
  await expect(member.getByText('Kod hatalı.')).toBeVisible();
  expect(database(`SELECT account_status FROM members WHERE id = ${id}`)).toBe('code-issued');
});

test('the board renews and withdraws a link, and sees who is still missing', async ({ page, browser }) => {
  const { id } = oldMember(COMPLETE);
  await signIn(page);
  const first = await makeLink(page, id);
  await page.getByText('Yenile veya geri al').click();
  await page.getByRole('button', { name: 'Yeni bağlantı' }).click();
  await expect(page.getByText(first.link)).toHaveCount(0);
  const second = /http\S+/.exec(new URL((await page.getByRole('link', { name: 'WhatsApp’ta aç' }).getAttribute('href'))!).searchParams.get('text')!)![0];
  const member = await visitor(browser);
  await member.goto(first.link);
  await expect(member.getByText('Bu bağlantı artık çalışmıyor.')).toBeVisible();
  await member.goto(second);
  await expect(member.getByText('Adım 1 / 3')).toBeVisible();

  await page.goto(`${portal}/uyeler/hesaplar`);
  await expect(page.getByRole('link', { name: 'WhatsApp’ta aç: Giriş Denemesi' }).first()).toBeVisible();
  await page.goto(`${portal}/uyeler/hesaplar/yazdir`);
  await expect(page.getByRole('img', { name: 'QR kodu: Giriş Denemesi' }).first()).toBeVisible();

  await page.goto(`${portal}/uyeler/${id}`);
  await page.getByText('Yenile veya geri al').click();
  await page.getByRole('button', { name: 'Bağlantıyı geri al' }).click();
  await expect(page.getByRole('button', { name: 'Hesap bağlantısı hazırla' })).toBeVisible();
  await member.reload();
  await expect(member.getByText('Bu bağlantı artık çalışmıyor.')).toBeVisible();

  // Too old, or the member left: the same page.
  const third = await makeLink(page, id);
  database(`UPDATE activation_links SET expires_at = now() - interval '1 minute' WHERE member_id = ${id}`);
  await member.goto(third.link);
  await expect(member.getByText('Bu bağlantı artık çalışmıyor.')).toBeVisible();
});

test('everyone gets a link in one go, except children and who has no number', async ({ page }) => {
  const old = oldMember();
  const before = database(`SELECT string_agg(format('(%s, %L)', id, account_status), ',') FROM members`);
  const logged = database('SELECT max(id) FROM log_entries');
  await signIn(page);
  await page.goto(`${portal}/uyeler/hesaplar`);
  await page.getByRole('button', { name: /üye için bağlantı hazırla$/ }).click();
  await expect(page.getByRole('button', { name: /üye için bağlantı hazırla$/ })).toHaveCount(0);
  expect(database(`SELECT count(*) FROM activation_links WHERE member_id = ${old.id}`)).toBe('1');
  expect(database(`SELECT count(*) FROM activation_links l JOIN members m ON m.id = l.member_id WHERE m.fee_type = 'child' OR m.member_number IS NULL OR m.deactivated_on IS NOT NULL`)).toBe('0');
  // The other tests count on the members of the seed as they were.
  database('DELETE FROM activation_links');
  database(`DELETE FROM log_entries WHERE id > ${logged} AND action = 'account-link-made'`);
  database(`UPDATE members m SET account_status = b.state::enum_members_account_status FROM (VALUES ${before}) b(id, state) WHERE m.id = b.id`);
});
