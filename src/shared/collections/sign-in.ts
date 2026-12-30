import type { CollectionConfig } from 'payload';
import { nobody } from '@/shared/access';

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
