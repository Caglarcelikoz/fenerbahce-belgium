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
import type { Problems } from '@/portal/field';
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

/** What the board sends, and what is wrong with it per field. */
function readForm(form: FormData): { filled: Confirmed; problems: Problems } {
  const problems: Problems = {};
  const typed = (name: string, longest = 100) => text(form, name).slice(0, longest);
  const need = (name: string, right: unknown, problem: string) => { if (!right) problems[name] = typed(name) ? problem : 'Bu alanı doldur.'; };

  const memberNumber = Number(typed('memberNumber'));
  need('memberNumber', Number.isInteger(memberNumber) && memberNumber > 0 && memberNumber <= 99_999, 'Üye numarasını 142 gibi yaz.');
  const [firstName, lastName] = [typed('firstName'), typed('lastName')];
  need('firstName', firstName, '');
  need('lastName', lastName, '');
  const feeType = typed('feeType') as keyof typeof FEE_TYPES;
  need('feeType', Object.hasOwn(FEE_TYPES, feeType), 'Aidat türünü seç.');
  const birthDate = typed('birthDate');
  if (birthDate && (!isDay(birthDate) || Date.parse(birthDate) > Date.now())) problems.birthDate = 'Doğum tarihi doğru değil.';
  const email = typed('email', 254).toLowerCase();
  if (email && !looksLikeEmail(email)) problems.email = 'E-posta adresini ad@ornek.com gibi yaz.';
  const country = COUNTRIES.find(({ value }) => value === typed('country'))?.value;
  const phone = typed('phone', 40) && internationalPhone(typed('phone', 40), country ?? HOME_COUNTRY);
  if (phone === null) problems.phone = 'Telefon numarası doğru değil.';
  const [gender, province] = [typed('gender') as keyof typeof GENDERS, typed('province')];
  const congressMember = typed('congressMember') === 'yes';

  const member: Confirmed['member'] = {
    firstName, lastName, feeType, congressMember, cardPrinted: typed('cardPrinted') === 'yes',
    birthDate: birthDate || null, gender: Object.hasOwn(GENDERS, gender) ? gender : null, phone: phone || null, email: email || null,
    country: (country as Confirmed['member']['country']) ?? null, province: country === HOME_COUNTRY && isProvince(province) ? province : null,
    address: typed('address', 200) || null, postalCode: typed('postalCode', 12) || null, city: typed('city') || null,
    congressNumber: (congressMember && typed('congressNumber', 40)) || null,
  };
  if (feeType !== 'child' && !['yes', 'no'].includes(typed('paid'))) problems.paid = 'Ödeyip ödemediğini seç.';
  if (feeType === 'child' || typed('paid') !== 'yes') return { filled: { memberNumber, member, payment: null }, problems };
  const [amount, paidOn, method, dayUnknown] = [readAmount(typed('amount')), typed('paidOn'), typed('method') as keyof typeof SAVED_METHODS, typed('dayUnknown') === 'yes'];
  need('amount', amount, 'Tutarı 80 veya 80,50 gibi yaz.');
  if (!dayUnknown && !isDay(paidOn)) problems.paidOn = 'Ödeme tarihini yaz veya tarihin bilinmediğini işaretle.';
  need('method', Object.hasOwn(SAVED_METHODS, method), 'Ödeme yöntemini seç.');
  return { filled: { memberNumber, member, payment: { amount: amount ?? 0, paidOn: dayUnknown ? null : paidOn, method, enough: typed('enough') === 'yes' } }, problems };
}

/** Only there after the board opened the numbers. An empty field takes that number away. */
function readNumbers(form: FormData, problems: Problems) {
  const numbers: Person['numbers'] = [];
  for (const kind of Object.keys(NUMBER_KINDS).filter(isNumberKind)) {
    const typed = text(form, kind);
    const number = typed && readNumber(kind, typed);
    if (number === null) problems[kind] = 'Bu numara doğru değil. Başka bir belgeninse onu doğru alana yaz.';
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

export type ConfirmState = FormState & { problems?: Problems };

export async function confirmStep(_: ConfirmState, form: FormData): Promise<ConfirmState> {
  const { me, payload, id } = await start(form);
  const { filled, problems } = readForm(form);
  if (text(form, 'numbersOpen') === 'yes') {
    await requireLevel('identity', 'edit');
    filled.numbers = readNumbers(form, problems);
  }
  if (Object.keys(problems).length) return { problems };
  let memberId: number;
  try {
    memberId = await confirmPerson(payload, id, filled, me);
  } catch (error) {
    if (!(error instanceof WaitingRefused)) throw error;
    return error.field ? { problems: { [error.field]: error.message } } : { error: error.message };
  }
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
