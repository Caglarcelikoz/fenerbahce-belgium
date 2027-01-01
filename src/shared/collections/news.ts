import type { CollectionConfig } from 'payload';
import { inArea } from '@/shared/access';
import { optionsOf } from '@/shared/members/labels';
import { CATEGORIES } from '@/shared/news/news';
import { bodyField, descriptionField, photoField, preview, stateField, titleField } from './publishing';
import { refreshSite } from './site';

export const News: CollectionConfig = {
  slug: 'news',
  labels: { singular: 'Haber', plural: 'Haberler' },
  defaultSort: '-publishOn',
  ...inArea('content'),
  admin: {
    group: 'İçerik', hideAPIURL: true, useAsTitle: 'title', defaultColumns: ['title', 'photo', 'category', 'publishOn', 'languages'],
    description: 'Derneğin kendi haberleri. Her dilin kendi taslağı ve yayını vardır. Önizleme, son kaydettiğin hâli gösterir.',
    preview: preview('news'),
  },
  hooks: { afterChange: [refreshSite], afterDelete: [refreshSite] },
  fields: [
    titleField,
    photoField('Haberin başında büyük görünür. Dik fotoğraflar en iyi durur. Önemli yeri, fotoğrafı düzenlerken odak noktasıyla seçersin.'),
    bodyField,
    descriptionField,
    stateField('news', 'Türkçesi taslaksa haber hiçbir dilde görünmez.'),
    { name: 'publishOn', label: 'Yayın zamanı', type: 'date', required: true, index: true, defaultValue: () => new Date().toISOString(), admin: { position: 'sidebar', date: { pickerAppearance: 'dayAndTime', displayFormat: 'dd.MM.yyyy HH:mm' }, description: 'İleri bir zaman seçersen haber o zaman kendiliğinden görünür.' } },
    { name: 'match', label: 'Maç', type: 'relationship', relationTo: 'matches', index: true, admin: { position: 'sidebar', allowCreate: false, allowEdit: false, description: 'Haber bir maçla ilgiliyse. Maç haberin altında görünür.' } },
    { name: 'event', label: 'Etkinlik', type: 'relationship', relationTo: 'events', index: true, admin: { position: 'sidebar', allowCreate: false, allowEdit: false, description: 'Haber bir etkinlikle ilgiliyse. Etkinlik haberin altında görünür.' } },
    { name: 'category', label: 'Tür', type: 'select', required: true, defaultValue: 'association', options: optionsOf(CATEGORIES), admin: { position: 'sidebar', isClearable: false } },
  ],
};
