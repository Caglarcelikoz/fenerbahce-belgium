import type { CollectionConfig } from 'payload';
import { may, nobody } from '@/shared/access';
import { optionsOf } from '@/shared/members/labels';
import { WAITING_STATES } from '@/shared/waiting/labels';

/**
 * People from the old workbook who wait until the board confirms them one by one. They are not members yet.
 * Changed only in `shared/waiting/waiting`. Once someone is a member, only the number and the name stay here.
 */
export const WaitingMembers: CollectionConfig = {
  slug: 'waiting-members',
  labels: { singular: 'Excel listesindeki kişi', plural: 'Excel listesi' },
  admin: { hidden: true }, // has its own page
  custom: { area: 'members' },
  // The details hold a payment as well.
  access: { create: nobody, read: async (args) => (await may('members', 'view')(args)) && may('payments', 'view')(args), update: nobody, delete: nobody },
  fields: [
    { name: 'memberNumber', label: 'Üye numarası', type: 'number', required: true, unique: true },
    { name: 'firstName', label: 'Ad', type: 'text' },
    { name: 'lastName', label: 'Soyad', type: 'text' },
    { name: 'state', label: 'Durum', type: 'select', required: true, defaultValue: 'waiting', index: true, options: optionsOf(WAITING_STATES) },
    { name: 'doubts', label: 'Bakılacak noktalar', type: 'json' },
    { name: 'details', label: 'Bilgiler', type: 'json' },
    { name: 'numberKinds', label: 'Kimlik numaraları', type: 'json' },
    { name: 'sealed', type: 'text', access: { read: nobody } }, // the identity numbers themselves
    { name: 'reason', label: 'Neden', type: 'textarea' },
    { name: 'member', label: 'Üye', type: 'relationship', relationTo: 'members' },
    { name: 'decidedBy', label: 'Karar veren', type: 'relationship', relationTo: 'board-users' },
    { name: 'decidedAt', label: 'Karar tarihi', type: 'date' },
  ],
};
