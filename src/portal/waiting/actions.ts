'use server';

import { refresh } from 'next/cache';
import { redirect } from 'next/navigation';
import { looksLikeEmail, text } from '@/shared/form-data';
import { isNumberKind, NUMBER_KINDS, type NumberKind, readNumber, showNumber } from '@/shared/identity/numbers';
import { identityIsOpen } from '@/shared/identity/seal';
import { FEE_TYPES, GENDERS } from '@/shared/members/labels';
import { internationalPhone } from '@/shared/members/phone';
import { COUNTRIES, HOME_COUNTRY, isProvince } from '@/shared/members/places';
import { SAVED_METHODS } from '@/shared/payments/labels';
import { readAmount } from '@/shared/payments/rules';
import { addPeople, compare, type Confirmed, confirmPerson, openNumbers, returnPerson, skipPerson, WaitingRefused } from '@/shared/waiting/waiting';
import { type Person, readPeople } from '@/shared/waiting/workbook';
import { NotAWorkbook } from '@/shared/waiting/xlsx';
import { portalOnly } from '@/portal/portal-only';
import { payloadClient, requireLevel } from '@/portal/session';
import type { FormState } from '@/portal/sign-in/actions';

// Every function here can be called by anyone who knows its address, so each one checks for itself.

/** Confirming someone makes a member and a payment, so it takes the right to do both. */
async function start(form: FormData) {
  await portalOnly();
  await requireLevel('payments', 'edit');
  const me = await requireLevel('members', 'edit');
  const id = Number(text(form, 'id'));
  return { me, payload: await payloadClient(), id: Number.isSafeInteger(id) && id > 0 && id < 2 ** 31 ? id : 0 };
}

const nameOf = ({ memberNumber, firstName, lastName }: Person) => `${memberNumber} ${firstName} ${lastName}`.trim();

export type ImportState = FormState & { found?: { people: number; fresh: number; known: number; doubtful: number; taken: string[] } };

/** First shows what is in the file. Saves only when the board says so, and then reads the file again. */
export async function importStep(_: ImportState, form: FormData): Promise<ImportState> {
  const { me, payload } = await start(form);
  if (!identityIsOpen()) return { error: 'Kimlik bilgileri burada henüz kapalı. Liste ancak açıldıktan sonra alınabilir.' };
  const file = form.get('file');
  if (!(file instanceof File) || !file.size) return { error: 'Bir Excel dosyası seç.' };
  let people: Person[];
  try {
    people = readPeople(Buffer.from(await file.arrayBuffer()));
  } catch (error) {
    if (error instanceof NotAWorkbook) return { error: 'Bu dosya okunamadı. ÜYELER, ÖDEMELER ve YÖNETİM KURULU sayfaları olan üye dosyasını seç (.xlsx).' };
    throw error;
  }
  if (text(form, 'save') !== 'yes') {
    const { fresh, known, taken } = await compare(payload, people);
    return { found: { people: people.length, fresh: fresh.length, known, doubtful: fresh.filter(({ doubts }) => doubts.length).length, taken: taken.map(nameOf) } };
  }
  const added = await addPeople(payload, people, me);
  refresh();
  return { done: `${added} kişi listeye alındı.` };
}

const isDay = (day: string) => /^\d{4}-\d\d-\d\d$/.test(day) && !Number.isNaN(Date.parse(day)) && new Date(day).toISOString().startsWith(day) && day > '1900';

/** What the board sends, or what is wrong with it. */
function readForm(form: FormData): Confirmed | string {
  const typed = (name: string, longest = 100) => text(form, name).slice(0, longest);
  const memberNumber = Number(typed('memberNumber'));
  if (!Number.isInteger(memberNumber) || memberNumber < 1 || memberNumber > 99_999) return 'Üye numarasını 142 gibi yaz.';
  const [firstName, lastName] = [typed('firstName'), typed('lastName')];
  if (!firstName || !lastName) return 'Ad ve soyad zorunlu.';
  const feeType = typed('feeType') as keyof typeof FEE_TYPES;
  if (!Object.hasOwn(FEE_TYPES, feeType)) return 'Aidat türünü seç.';
  const birthDate = typed('birthDate');
  if (birthDate && (!isDay(birthDate) || Date.parse(birthDate) > Date.now())) return 'Doğum tarihi doğru değil.';
  const email = typed('email', 254).toLowerCase();
  if (email && !looksLikeEmail(email)) return 'E-posta adresi doğru değil.';
  const country = COUNTRIES.find(({ value }) => value === typed('country'))?.value;
  const phone = typed('phone', 40) && internationalPhone(typed('phone', 40), country ?? HOME_COUNTRY);
  if (phone === null) return 'Telefon numarası doğru değil.';
  const [gender, province] = [typed('gender') as keyof typeof GENDERS, typed('province')];
  const congressMember = typed('congressMember') === 'yes';

  const member: Confirmed['member'] = {
    firstName, lastName, feeType, congressMember, cardPrinted: typed('cardPrinted') === 'yes',
    birthDate: birthDate || null, gender: Object.hasOwn(GENDERS, gender) ? gender : null, phone: phone || null, email: email || null,
    country: (country as Confirmed['member']['country']) ?? null, province: country === HOME_COUNTRY && isProvince(province) ? province : null,
    address: typed('address', 200) || null, postalCode: typed('postalCode', 12) || null, city: typed('city') || null,
    congressNumber: (congressMember && typed('congressNumber', 40)) || null,
  };
  if (feeType === 'child' || typed('paid') === 'no') return { memberNumber, member, payment: null };
  if (typed('paid') !== 'yes') return 'Ödeyip ödemediğini seç.';
  const [amount, paidOn, method, dayUnknown] = [readAmount(typed('amount')), typed('paidOn'), typed('method') as keyof typeof SAVED_METHODS, typed('dayUnknown') === 'yes'];
  if (!amount) return 'Tutarı 80 veya 80,50 gibi yaz.';
  if (!dayUnknown && !isDay(paidOn)) return 'Ödeme tarihini yaz veya tarihin bilinmediğini işaretle.';
  if (!Object.hasOwn(SAVED_METHODS, method)) return 'Ödeme yöntemini seç.';
  return { memberNumber, member, payment: { amount, paidOn: dayUnknown ? null : paidOn, method, enough: typed('enough') === 'yes' } };
}

/** Only there after the board opened the numbers. An empty field takes that number away. */
function readNumbers(form: FormData): Person['numbers'] | string {
  const numbers: Person['numbers'] = [];
  for (const kind of Object.keys(NUMBER_KINDS).filter(isNumberKind)) {
    const typed = text(form, kind);
    const number = typed && readNumber(kind, typed);
    if (number === null) return `${NUMBER_KINDS[kind]} doğru değil. Başka bir belgenin numarasıysa onu doğru alana yaz.`;
    if (number) numbers.push({ kind, number });
  }
  return numbers;
}

export type NumbersState = { error?: string; numbers?: Partial<Record<NumberKind, string>> };

export async function showNumbersStep(_: NumbersState, form: FormData): Promise<NumbersState> {
  const { payload, id } = await start(form);
  const me = await requireLevel('identity', 'edit');
  try {
    return { numbers: Object.fromEntries((await openNumbers(payload, id, me)).map(({ kind, number }) => [kind, showNumber(kind, number)])) };
  } catch (error) {
    if (error instanceof WaitingRefused) return { error: error.message };
    throw error;
  }
}

async function answer(work: () => Promise<void>, done: string): Promise<FormState> {
  try {
    await work();
  } catch (error) {
    if (error instanceof WaitingRefused) return { error: error.message };
    throw error;
  }
  refresh();
  return { done };
}

export async function confirmStep(_: FormState, form: FormData): Promise<FormState> {
  const { me, payload, id } = await start(form);
  const filled = readForm(form);
  if (typeof filled === 'string') return { error: filled };
  if (text(form, 'numbersOpen') === 'yes') {
    await requireLevel('identity', 'edit');
    const numbers = readNumbers(form);
    if (typeof numbers === 'string') return { error: numbers };
    filled.numbers = numbers;
  }
  let memberId = 0;
  const { error } = await answer(async () => { memberId = await confirmPerson(payload, id, filled, me); }, '');
  if (error) return { error };
  // On to the next one: after this number first, then from the start.
  const next = (after: number) => payload.find({ collection: 'waiting-members', where: { and: [{ state: { equals: 'waiting' } }, { memberNumber: { greater_than: after } }] }, sort: 'memberNumber', limit: 1, depth: 0, select: {} });
  const person = (await next(filled.memberNumber)).docs[0] ?? (await next(0)).docs[0];
  redirect(`/uyeler/aktarim${person ? `/${person.id}` : ''}?onaylandi=${memberId}`);
}

export async function skipStep(_: FormState, form: FormData): Promise<FormState> {
  const { me, payload, id } = await start(form);
  const reason = text(form, 'reason');
  if (reason.length < 3 || reason.length > 1000) return { error: 'Kısa bir neden yaz.' };
  return answer(() => skipPerson(payload, id, reason, me), 'Üye yapılmadı.');
}

export async function returnStep(_: FormState, form: FormData): Promise<FormState> {
  const { me, payload, id } = await start(form);
  return answer(() => returnPerson(payload, id, me), 'Yeniden sıraya alındı.');
}
