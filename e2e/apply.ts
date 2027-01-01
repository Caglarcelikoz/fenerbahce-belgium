import { expect, type Page } from '@playwright/test';
import sharp from 'sharp';
import { database, pick } from './portal';

const photo = () => sharp({ create: { width: 3000, height: 4000, channels: 3, background: '#17603A' } }).jpeg().toBuffer();
const files = (page: Page) => ({ portrait: page.locator('#portrait'), copy: page.locator('#copy') });
export const field = (page: Page, name: string) => page.locator(`[name="${name}"]`);

export async function fillIn(page: Page, email: string, changes: Record<string, string> = {}) {
  const values = {
    firstName: 'Deniz', lastName: 'Başvuran', birthDate: '1990-05-01', email, phone: '0470 00 00 00', address: 'Örnek Sokak 1', postalCode: '2000', city: 'Antwerpen', occupation: 'öğrenci', 'tc-number': '10000000146',
    referenceName0: 'Işıl Deneme', referenceContact0: 'isil@example.com', referenceName1: 'Tolga Eski', referenceContact1: '0470 11 11 11', ...changes,
  };
  for (const [name, value] of Object.entries(values)) await field(page, name).fill(value);
  await pick(page, 'gender', 'male');
}

export async function addFiles(page: Page) {
  const { portrait, copy } = files(page);
  await portrait.setInputFiles({ name: 'ben.jpg', mimeType: 'image/jpeg', buffer: await photo() });
  await expect(page.getByText('ben.jpg')).toBeVisible();
  await copy.setInputFiles({ name: 'kimlik.jpg', mimeType: 'image/jpeg', buffer: await photo() });
  await expect(page.getByText('kimlik.jpg')).toBeVisible();
  for (const tick of ['bylaws', 'privacy']) await page.locator(`#${tick}`).check();
}

/** Sends a whole application and gives its number. */
export async function apply(page: Page, email: string, references: Record<string, string>) {
  await page.goto('/tr/uye-ol');
  await pick(page, 'province', 'BE10');
  await fillIn(page, email, { phone: '0470 99 99 99', ...references });
  await addFiles(page);
  await page.getByRole('button', { name: 'Başvuruyu gönder' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Başvurunu aldık');
  return Number(database(`SELECT max(id) FROM applications WHERE email = '${email}'`));
}
