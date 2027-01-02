import { APIError, type CollectionAfterChangeHook, type CollectionBeforeChangeHook, type CollectionBeforeDeleteHook, type CollectionConfig, type Field } from 'payload';
import { inArea, may, nobody } from '@/shared/access';
import { LANGUAGE_CODES, LANGUAGES_IN_TURKISH } from '@/shared/languages/languages';
import { ACCOUNT_LABELS, FEE_TYPES, GENDERS, optionsOf, STATUS_LABELS } from '@/shared/members/labels';
import { storedDay } from '@/shared/members/periods';
import { removeFiles } from '@/shared/files/private-files';
import { accountOf, endMemberAccess } from '@/shared/member-access/store';
import { nextNumber } from '@/shared/members/register';
import { cityName, COUNTRIES, HOME_COUNTRY, PROVINCES } from '@/shared/members/places';
import { endFamily } from '@/shared/family/family';
import { dayInBelgium, memberStatus } from '@/shared/members/status';

declare module 'payload' {
  interface RequestContext {
    /** The member changed the address and has the new mailbox, so the devices stay signed in. */
    keepSignedIn?: boolean;
  }
}

const day = { date: { pickerAppearance: 'dayOnly', displayFormat: 'dd.MM.yyyy' } } as const;
/** Changed only by our own code, which checks the rules and writes the log. */
const fixed = { access: { create: nobody, update: nobody } };
const shown = { readOnly: true, position: 'sidebar' } as const;
const row = (...fields: Field[]): Field => ({ type: 'row', fields });
const inBelgium = (data: { country?: string | null }) => data.country === HOME_COUNTRY;

/** Only Belgium has a province, so an old one cannot stay behind unseen. The city is always written in the same way. */
const onePlace: CollectionBeforeChangeHook = ({ data, originalDoc }) => {
  const country = data.country === undefined ? originalDoc?.country : data.country;
  return { ...data, ...(data.city && { city: cityName(data.city, country) }), ...(country !== HOME_COUNTRY && { province: null }) };
};

/** An exempt child never pays, so it gets its number at once. */
const numberForChild: CollectionBeforeChangeHook = async ({ data, originalDoc, req }) => {
  const { feeType, memberNumber } = { ...originalDoc, ...data };
  return feeType === 'child' && !memberNumber ? { ...data, memberNumber: await nextNumber(req.payload, req) } : data;
};

/** Money that came in stays on record, also a part of the fee from someone without a number, and also when it was reversed. */
const keepWhoPaid: CollectionBeforeDeleteHook = async ({ id, req }) => {
  const { totalDocs } = await req.payload.count({ collection: 'payments', where: { member: { equals: id } }, req });
  if (totalDocs) throw new APIError('Bu üyenin ödeme kaydı var, silinemez.', 400, undefined, true);
};

/** The address is the key to an account, so two open accounts can never share one (F7). Without an account it is only contact data. */
const ownAddress: CollectionBeforeChangeHook = async ({ data, originalDoc, req }) => {
  const { email, accountStatus } = { ...originalDoc, ...data };
  if (!email || accountStatus !== 'active' || (originalDoc?.accountStatus === 'active' && originalDoc.email === email)) return data;
  const other = await accountOf(req.payload, email, req);
  if (other && other.id !== originalDoc?.id) throw new APIError('Bu e-posta adresi başka bir üyenin hesabında kullanılıyor. Her hesabın kendi adresi olmalı.', 400, undefined, true);
  return data;
};

/** Whoever lost the mailbox, left or has no account any more is signed out everywhere. */
const endAccess: CollectionAfterChangeHook = async ({ doc, previousDoc, operation, req }) => {
  if (operation !== 'update' || previousDoc.accountStatus !== 'active') return;
  const moved = (doc.email ?? '') !== (previousDoc.email ?? '') && !req.context.keepSignedIn;
  if (moved || doc.deactivatedOn || doc.accountStatus !== 'active') await endMemberAccess(req.payload, doc.id, req);
};

/** Whoever was removed no longer sees or shows the card of a family member. Coming back does not bring the links back. */
const endLinks: CollectionAfterChangeHook = async ({ doc, previousDoc, operation, req }) => {
  if (operation === 'update' && doc.deactivatedOn && !previousDoc.deactivatedOn) await endFamily(req.payload, doc.id, req);
};

const forgetFamily: CollectionBeforeDeleteHook = async ({ id, req }) => {
  await endFamily(req.payload, Number(id), req);
};

const forgetAccess: CollectionBeforeDeleteHook = async ({ id, req }) => {
  await req.payload.delete({ collection: 'activation-links', where: { member: { equals: id } }, req });
  await endMemberAccess(req.payload, Number(id), req);
};

const forgetPrivate: CollectionBeforeDeleteHook = async ({ id, req }) => {
  await req.payload.delete({ collection: 'identity-records', where: { member: { equals: id } }, req });
  await removeFiles(req.payload, { member: Number(id) }, undefined, req);
};

const access = inArea('members');

export const Members: CollectionConfig = {
  slug: 'members',
  labels: { singular: 'Üye', plural: 'Üyeler' },
  admin: { group: 'Üyelik', hideAPIURL: true, useAsTitle: 'lastName', defaultColumns: ['memberNumber', 'firstName', 'lastName', 'status', 'validUntil'] },
  ...access,
  access: {
    ...access.access,
    // Someone with a number stays, so the number can never go to another person.
    delete: async (args) => (await may('members', 'edit')(args)) && { memberNumber: { exists: false } },
  },
  hooks: { beforeChange: [onePlace, numberForChild, ownAddress], afterChange: [endAccess, endLinks], beforeDelete: [keepWhoPaid, forgetFamily, forgetAccess, forgetPrivate] },
  fields: [
    row({ name: 'firstName', label: 'Ad', type: 'text', required: true }, { name: 'lastName', label: 'Soyad', type: 'text', required: true }),
    row(
      { name: 'birthDate', label: 'Doğum tarihi', type: 'date', admin: day, hooks: { beforeChange: [({ value }) => value && storedDay(dayInBelgium(value))] } },
      { name: 'gender', label: 'Cinsiyet', type: 'select', options: optionsOf(GENDERS) },
    ),
    row({ name: 'phone', label: 'Telefon', type: 'text', maxLength: 40 }, { name: 'email', label: 'E-posta', type: 'email' }),
    row(
      { name: 'country', label: 'Ülke', type: 'select', options: COUNTRIES },
      { name: 'province', label: 'Bölge', type: 'select', options: optionsOf(PROVINCES), admin: { condition: inBelgium } },
    ),
    { name: 'address', label: 'Sokak ve numara', type: 'text', maxLength: 200 },
    row({ name: 'postalCode', label: 'Posta kodu', type: 'text', maxLength: 12 }, { name: 'city', label: 'Şehir', type: 'text', maxLength: 100 }),
    row(
      { name: 'language', label: 'Dil', type: 'select', options: LANGUAGE_CODES.map((value) => ({ value, label: LANGUAGES_IN_TURKISH[value] })) },
      { name: 'occupation', label: 'Meslek', type: 'text', maxLength: 100 },
    ),
    row(
      { name: 'feeType', label: 'Aidat türü', type: 'select', required: true, defaultValue: 'standard', options: optionsOf(FEE_TYPES) },
      { name: 'congressNumber', label: 'Kongre üyesi numarası', type: 'text', maxLength: 40, admin: { condition: (data) => !!data.congressMember } },
    ),
    { name: 'congressMember', label: 'Fenerbahçe SK kongre üyesi', type: 'checkbox', defaultValue: false },
    { name: 'cardPrinted', label: 'Üye kartı basıldı', type: 'checkbox', defaultValue: false },
    {
      name: 'status', label: 'Durum', type: 'select', virtual: true, admin: shown, options: optionsOf(STATUS_LABELS),
      hooks: { afterRead: [({ siblingData }) => memberStatus(siblingData)] },
    },
    { name: 'memberNumber', label: 'Üye numarası', type: 'number', unique: true, min: 1, admin: shown, ...fixed },
    { name: 'validUntil', label: 'Geçerlilik sonu', type: 'date', admin: { ...day, ...shown }, ...fixed },
    { name: 'deactivatedOn', label: 'Üyelikten çıkarılma tarihi', type: 'date', admin: { ...day, ...shown }, ...fixed },
    { name: 'deactivationReason', label: 'Çıkarılma nedeni', type: 'textarea', admin: { ...shown, condition: (data) => !!data.deactivatedOn }, ...fixed },
    { name: 'accountStatus', label: 'Hesap durumu', type: 'select', required: true, defaultValue: 'none', options: optionsOf(ACCOUNT_LABELS), admin: shown, ...fixed },
    { name: 'accountActivatedAt', label: 'Hesap açılışı', type: 'date', admin: { ...day, ...shown }, ...fixed },
    { name: 'privacyAcceptedAt', label: 'Gizlilik metnini kabul etti', type: 'date', admin: { ...day, ...shown }, ...fixed },
    // What the QR code of the card holds (ADR 0006). Whoever knows it can copy the card, so nobody reads it: see `cardCodeOf`.
    { name: 'cardCode', type: 'text', unique: true, hidden: true, access: { create: nobody, read: nobody, update: nobody } },
    { name: 'lastSignInAt', label: 'Son giriş', type: 'date', admin: { ...day, ...shown }, ...fixed },
  ],
};

/** One row per Membership Period. Made only when the fee is paid, see `recordPayment`. */
export const MembershipPeriods: CollectionConfig = {
  slug: 'membership-periods',
  labels: { singular: 'Üyelik dönemi', plural: 'Üyelik dönemleri' },
  admin: { hidden: true },
  custom: { area: 'members' },
  access: { create: nobody, read: may('members', 'view'), update: nobody, delete: nobody },
  fields: [
    { name: 'member', label: 'Üye', type: 'relationship', relationTo: 'members', required: true, index: true },
    { name: 'startsOn', label: 'Başlangıç', type: 'date', required: true },
    { name: 'endsOn', label: 'Bitiş', type: 'date', required: true },
  ],
};
