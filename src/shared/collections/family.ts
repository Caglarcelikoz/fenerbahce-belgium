import type { CollectionConfig } from 'payload';
import { may, nobody } from '@/shared/access';
import { FAMILY_KINDS, FAMILY_STATES } from '@/shared/family/rules';
import { optionsOf } from '@/shared/members/labels';

/** One row for two members who belong together. Written only by `shared/family`; the board sees it on the record of the member. */
export const FamilyLinks: CollectionConfig = {
  slug: 'family-links',
  labels: { singular: 'Aile bağı', plural: 'Aile bağları' },
  admin: { hidden: true },
  custom: { area: 'members' },
  access: { create: nobody, read: may('members', 'view'), update: nobody, delete: nobody },
  fields: [
    { name: 'member', label: 'Üye', type: 'relationship', relationTo: 'members', required: true, index: true }, // who asked, or the parent
    { name: 'relative', label: 'Aile üyesi', type: 'relationship', relationTo: 'members', index: true }, // empty when what was typed fits nobody: it only counts as an attempt
    { name: 'kind', label: 'Tür', type: 'select', required: true, options: optionsOf(FAMILY_KINDS) },
    { name: 'state', label: 'Durum', type: 'select', required: true, index: true, options: optionsOf(FAMILY_STATES) },
  ],
};
