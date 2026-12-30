import type { CollectionConfig } from 'payload';
import { boardUsersOnly } from '@/shared/access';

export const BoardUsers: CollectionConfig = {
  slug: 'board-users',
  labels: { singular: 'Yönetim kullanıcısı', plural: 'Yönetim kullanıcıları' },
  auth: true,
  admin: { useAsTitle: 'name', defaultColumns: ['name', 'email'] },
  access: {
    admin: ({ req }) => req.user?.collection === 'board-users',
    create: boardUsersOnly,
    read: boardUsersOnly,
    update: boardUsersOnly,
    delete: boardUsersOnly,
  },
  fields: [{ name: 'name', label: 'Ad soyad', type: 'text', required: true }],
};
