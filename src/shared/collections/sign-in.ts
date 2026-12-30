import type { CollectionConfig } from 'payload';
import { boardUsersOnly } from '@/shared/access';

const nobody = () => false;
const secret = { access: { create: nobody, read: nobody, update: nobody, delete: nobody }, admin: { hidden: true } };

/** Codes sent by email. Only fingerprints are stored. Rows stay a day, to limit how many codes go out. */
export const SignInCodes: CollectionConfig = {
  slug: 'sign-in-codes',
  ...secret,
  fields: [
    { name: 'user', type: 'relationship', relationTo: 'board-users', required: true, index: true },
    { name: 'browser', type: 'text', required: true, unique: true },
    { name: 'code', type: 'text', required: true },
    { name: 'attempts', type: 'number', required: true, defaultValue: 0 },
    { name: 'expiresAt', type: 'date', required: true },
    { name: 'usedAt', type: 'date' },
  ],
};

/** For when email does not work. Each works once and is stored as a fingerprint. */
export const RecoveryCodes: CollectionConfig = {
  slug: 'recovery-codes',
  ...secret,
  fields: [
    { name: 'user', type: 'relationship', relationTo: 'board-users', required: true, index: true },
    { name: 'code', type: 'text', required: true, unique: true },
  ],
};

export const LogEntries: CollectionConfig = {
  slug: 'log-entries',
  labels: { singular: 'Kayıt', plural: 'Kayıtlar' },
  defaultSort: '-createdAt',
  admin: { useAsTitle: 'action', defaultColumns: ['createdAt', 'action', 'by', 'about'] },
  access: { create: nobody, read: boardUsersOnly, update: nobody, delete: nobody },
  fields: [
    {
      name: 'action',
      label: 'İşlem',
      type: 'select',
      required: true,
      options: [
        { value: 'invited', label: 'Davet edildi' },
        { value: 'password-reset', label: 'Parolası sıfırlandı' },
        { value: 'password-set', label: 'Parola belirledi' },
        { value: 'email-changed', label: 'E-postası değiştirildi' },
        { value: 'recovery-codes-made', label: 'Kurtarma kodları oluşturdu' },
        { value: 'recovery-code-used', label: 'Kurtarma koduyla girdi' },
      ],
    },
    { name: 'by', label: 'Yapan', type: 'relationship', relationTo: 'board-users' },
    { name: 'about', label: 'İlgili kişi', type: 'relationship', relationTo: 'board-users' },
  ],
};
