import type { CollectionConfig, Field } from 'payload';
import { inArea, may, nobody } from '@/shared/access';
import { FEE_TYPES, optionsOf } from '@/shared/members/labels';
import { SAVED_METHODS } from '@/shared/payments/labels';
import type { PaidFeeType } from '@/shared/payments/rules';

const paid = Object.fromEntries(Object.entries(FEE_TYPES).filter(([type]) => type !== 'child')) as Record<PaidFeeType, string>;
const noMoreThanCents = (value: unknown) => value === null || value === undefined || (typeof value === 'number' && value > 0 && value <= 10_000 && Math.abs(value * 100 - Math.round(value * 100)) < 1e-6);

/** What a member pays, per year. A payment keeps the amount of its own day, so a change here never touches what is already paid. */
export const Fees: CollectionConfig = {
  slug: 'fees',
  labels: { singular: 'Aidat tutarları', plural: 'Aidat tutarları' },
  defaultSort: '-year',
  admin: {
    group: 'Kurallar', hideAPIURL: true, useAsTitle: 'year', defaultColumns: ['year', ...Object.keys(paid)],
    description: 'Her yıl için bir kayıt. Yeni yılın tutarları girilmediyse son girilen yıl geçerli kalır. Değişiklik yalnızca bundan sonra girilen ödemeler için geçerlidir; eski ödemeler ve dönemler aynı kalır. Çocuklar aidattan muaftır. Boş bırakılan türde o yıl ödeme alınmaz.',
  },
  ...inArea('rules'),
  fields: [
    { name: 'year', label: 'Yıl', type: 'number', required: true, unique: true, min: 2007, max: 2100, admin: { step: 1 }, validate: (value: unknown) => (Number.isInteger(value) && Number(value) >= 2007 && Number(value) <= 2100) || 'Yılı 2027 gibi yaz.' },
    {
      type: 'row',
      fields: (Object.keys(paid) as PaidFeeType[]).map((type): Field => ({
        name: type, label: `${paid[type]} (€)`, type: 'number', required: type === 'standard', admin: { width: '33%', step: 0.01 },
        validate: (value: unknown) => (type === 'standard' && !value ? 'Bu tutar zorunlu.' : noMoreThanCents(value) || 'Sıfırdan büyük bir tutar yaz, en fazla iki ondalıkla.'),
      })),
    },
  ],
};

const euros = { type: 'number', required: true, min: 0 } as const;
const day = { type: 'date', admin: { date: { pickerAppearance: 'dayOnly', displayFormat: 'dd.MM.yyyy' } } } as const;

/** Money that came in. Made and reversed only in `src/shared/payments/payments.ts`; nobody changes or deletes one. */
export const Payments: CollectionConfig = {
  slug: 'payments',
  labels: { singular: 'Ödeme', plural: 'Ödemeler' },
  defaultSort: '-paidOn',
  admin: { hidden: true }, // has its own page
  custom: { area: 'payments' },
  access: { create: nobody, read: may('payments', 'view'), update: nobody, delete: nobody },
  fields: [
    { name: 'member', label: 'Üye', type: 'relationship', relationTo: 'members', required: true, index: true },
    { name: 'amount', label: 'Tutar', ...euros },
    // The fee and its type on the day of payment, copied so that later changes leave them alone.
    { name: 'expected', label: 'Aidat', ...euros },
    { name: 'feeType', label: 'Aidat türü', type: 'select', required: true, options: optionsOf(paid) },
    { name: 'support', label: 'Destek', ...euros, defaultValue: 0 },
    { name: 'paidOn', label: 'Ödeme tarihi', required: true, index: true, ...day },
    // Only for a payment from the old workbook. `paidOn` then holds the last day of that year, so the totals per year are right.
    { name: 'dayUnknown', label: 'Tarih bilinmiyor', type: 'checkbox', defaultValue: false },
    { name: 'method', label: 'Yöntem', type: 'select', required: true, options: optionsOf(SAVED_METHODS) },
    // Empty as long as less than the fee came in, and after a reversal.
    { name: 'period', label: 'Dönem', type: 'relationship', relationTo: 'membership-periods', index: true },
    // Decides where a first period starts. After a correction this is the day of the first confirmation, see `confirmationDay`.
    { name: 'confirmedOn', label: 'Onay tarihi', required: true, ...day },
    { name: 'confirmedBy', label: 'Onaylayan', type: 'relationship', relationTo: 'board-users' },
    { name: 'reversedOn', label: 'Geri alma tarihi', ...day },
    { name: 'reversedBy', label: 'Geri alan', type: 'relationship', relationTo: 'board-users' },
    { name: 'reversalReason', label: 'Geri alma nedeni', type: 'textarea' },
  ],
};
