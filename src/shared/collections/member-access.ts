import type { CollectionConfig } from 'payload';
import { nobody } from '@/shared/access';

const secret = { access: { create: nobody, read: nobody, update: nobody, delete: nobody }, admin: { hidden: true } };

/** Codes and links by email, to sign in or to confirm a new address. Only fingerprints are stored. Rows stay a day, to limit how many go out. */
export const MemberCodes: CollectionConfig = {
  slug: 'member-codes',
  ...secret,
  fields: [
    { name: 'member', type: 'relationship', relationTo: 'members', index: true }, // empty for an address nobody has
    { name: 'address', type: 'text', required: true, index: true },
    { name: 'source', type: 'text', required: true, index: true },
    { name: 'browser', type: 'text', required: true, unique: true },
    { name: 'code', type: 'text', required: true },
    { name: 'link', type: 'text', required: true, unique: true },
    { name: 'newEmail', type: 'text' },
    { name: 'attempts', type: 'number', required: true, defaultValue: 0 },
    { name: 'expiresAt', type: 'date', required: true },
    { name: 'usedAt', type: 'date' },
  ],
};

/** The devices on which a member is signed in. */
export const MemberSessions: CollectionConfig = {
  slug: 'member-sessions',
  ...secret,
  fields: [
    { name: 'member', type: 'relationship', relationTo: 'members', required: true, index: true },
    { name: 'token', type: 'text', required: true, unique: true },
    { name: 'device', type: 'text' },
    { name: 'lastSeenAt', type: 'date', required: true },
    { name: 'expiresAt', type: 'date', required: true },
  ],
};

/**
 * The personal link with which an existing member opens the account. One per member.
 * The link itself is not stored: it follows from `nonce` and the key of the server, so the board can show the same one again.
 */
export const ActivationLinks: CollectionConfig = {
  slug: 'activation-links',
  ...secret,
  fields: [
    { name: 'member', type: 'relationship', relationTo: 'members', required: true, unique: true },
    { name: 'nonce', type: 'text', required: true },
    { name: 'link', type: 'text', required: true, unique: true },
    { name: 'expiresAt', type: 'date', required: true },
    { name: 'sentAt', type: 'date' }, // the board opened WhatsApp with it
  ],
};
