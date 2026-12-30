import type { CollectionConfig } from 'payload';
import { inArea } from '@/shared/access';
import { memberStatus } from '@/shared/members/status';

const day = { date: { pickerAppearance: 'dayOnly', displayFormat: 'dd.MM.yyyy' } } as const;

// The smallest member record that can have every Member Status. FB-06 builds the real register.
export const Members: CollectionConfig = {
  slug: 'members',
  labels: { singular: 'Üye', plural: 'Üyeler' },
  admin: { group: 'Üyelik', hideAPIURL: true, useAsTitle: 'lastName', defaultColumns: ['memberNumber', 'firstName', 'lastName', 'status', 'validUntil'] },
  ...inArea('members'),
  fields: [
    { name: 'firstName', label: 'Ad', type: 'text', required: true },
    { name: 'lastName', label: 'Soyad', type: 'text', required: true },
    { name: 'memberNumber', label: 'Üye numarası', type: 'number', unique: true, min: 1 },
    { name: 'validUntil', label: 'Geçerlilik sonu', type: 'date', admin: day },
    { name: 'deactivatedOn', label: 'Üyelikten çıkarılma tarihi', type: 'date', admin: day },
    {
      name: 'status',
      label: 'Durum',
      type: 'select',
      virtual: true,
      admin: { readOnly: true },
      options: [
        { value: 'awaiting-payment', label: 'Ödeme bekliyor' },
        { value: 'active', label: 'Aktif' },
        { value: 'lapsed', label: 'Süresi doldu' },
        { value: 'deactivated', label: 'Üyelikten çıkarıldı' },
      ],
      hooks: { afterRead: [({ siblingData }) => memberStatus(siblingData)] },
    },
  ],
};
