import type { CollectionConfig, GlobalConfig } from 'payload';
import { may, nobody } from '@/shared/access';
import { optionsOf } from '@/shared/members/labels';
import { NUMBER_KINDS } from '@/shared/identity/numbers';
import { loggedGlobal } from './log-entries';

const closed = { create: nobody, read: nobody, update: nobody, delete: nobody };

/** Which private file belongs to whom. The files themselves are in storage. Only `shared/files/private-files` works with it. */
export const PrivateFiles: CollectionConfig = {
  slug: 'private-files',
  access: closed,
  admin: { hidden: true },
  fields: [
    { name: 'kind', type: 'select', required: true, options: [{ value: 'portrait', label: 'Fotoğraf' }, { value: 'identity', label: 'Kimlik fotokopisi' }] },
    // One of the two. Neither while it is on its way to storage.
    { name: 'member', type: 'relationship', relationTo: 'members', index: true },
    { name: 'application', type: 'relationship', relationTo: 'applications', index: true },
    { name: 'name', type: 'text', required: true, unique: true },
    { name: 'ready', type: 'checkbox', required: true, defaultValue: false }, // false while it is on its way to storage
  ],
};

/** Identity numbers, sealed. Being allowed to view means knowing that one exists; opening goes through `shared/identity/records`. */
export const IdentityRecords: CollectionConfig = {
  slug: 'identity-records',
  labels: { singular: 'Kimlik numarası', plural: 'Kimlik numaraları' },
  admin: { hidden: true },
  custom: { area: 'identity' },
  access: { ...closed, read: may('identity', 'view') },
  indexes: [{ fields: ['member', 'kind'], unique: true }, { fields: ['application', 'kind'], unique: true }],
  fields: [
    { name: 'member', label: 'Üye', type: 'relationship', relationTo: 'members' },
    { name: 'application', label: 'Başvuru', type: 'relationship', relationTo: 'applications' },
    { name: 'kind', label: 'Tür', type: 'select', required: true, options: optionsOf(NUMBER_KINDS) },
    { name: 'sealed', type: 'text', required: true, access: { read: nobody } },
  ],
};

export const IdentityRules: GlobalConfig = loggedGlobal({
  slug: 'identity-rules',
  label: 'Kimlik fotokopisi',
  admin: { group: 'Üyelik', hideAPIURL: true },
  custom: { area: 'rules' },
  access: { read: may('rules', 'view'), update: may('rules', 'edit') },
  fields: [
    {
      name: 'copyDays', label: 'En çok kaç gün saklansın', type: 'number', required: true, defaultValue: 30, min: 1, max: 90,
      admin: { description: 'Kimlik fotokopisi yalnızca kontrol içindir ve kontrol edilince silinir. Unutulursa bu kadar gün sonra kendiliğinden silinir.' },
    },
  ],
});
