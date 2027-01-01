import type { CollectionConfig, Validate } from 'payload';
import { inArea } from '@/shared/access';
import { isLanguage, MAIN } from '@/shared/languages/languages';
import { CATEGORIES } from '@/shared/news/news';
import { previewLink } from '@/shared/news/preview';
import { richTextEditor } from '@/shared/rich-text/editor';
import { wordsOf } from '@/shared/rich-text/nodes';
import { optionsOf } from '@/shared/members/labels';
import { refreshSite } from './site';

/** Turkish stands in for a missing translation, so nothing is published before it. */
const mayPublish: Validate<string, { title?: string | null; body?: unknown }> = async (value, { data, id, req }) => {
  if (value !== 'published') return true;
  if (!data.title?.trim() || !wordsOf(data.body)) return 'Yayınlamadan önce bu dilde başlığı ve metni yaz.';
  if ((req.locale ?? MAIN) === MAIN) return true;
  const turkish = id ? await req.payload.findByID({ collection: 'news', id, locale: MAIN, depth: 0, disableErrors: true, select: { state: true } }) : null; // without `req`: reading with it would change the language this save is written in
  return turkish?.state === 'published' || 'Önce Türkçe metni yayınla. Diğer dillerde çevirisi olmayan yerde Türkçe metin görünür.';
};

export const News: CollectionConfig = {
  slug: 'news',
  labels: { singular: 'Haber', plural: 'Haberler' },
  defaultSort: '-publishOn',
  ...inArea('content'),
  admin: {
    group: 'İçerik', hideAPIURL: true, useAsTitle: 'title', defaultColumns: ['title', 'photo', 'category', 'publishOn', 'languages'],
    description: 'Derneğin kendi haberleri. Her dilin kendi taslağı ve yayını vardır. Önizleme, son kaydettiğin hâli gösterir.',
    preview: (doc, { locale }) => (typeof doc.id === 'number' ? previewLink(doc.id, isLanguage(locale) ? locale : MAIN) : null),
  },
  hooks: { afterChange: [refreshSite], afterDelete: [refreshSite] },
  fields: [
    { name: 'title', label: 'Başlık', type: 'text', localized: true, maxLength: 120 },
    { name: 'photo', label: 'Fotoğraf', type: 'upload', relationTo: 'photos', admin: { components: { Cell: '/portal/cms/cells#PhotoCell' }, description: 'Haberin başında büyük görünür. Dik fotoğraflar en iyi durur. Önemli yeri, fotoğrafı düzenlerken odak noktasıyla seçersin.' } },
    { name: 'body', label: 'Metin', type: 'richText', localized: true, editor: richTextEditor },
    { name: 'description', label: 'Google açıklaması', type: 'textarea', localized: true, maxLength: 160, admin: { rows: 2, description: 'Google’da ve paylaşılan bağlantıda görünür. Boş bırakırsan metnin başı kullanılır.' } },
    {
      name: 'state', label: 'Bu dilde durum', type: 'select', localized: true, defaultValue: 'draft', options: [{ value: 'draft', label: 'Taslak' }, { value: 'published', label: 'Yayında' }], validate: mayPublish as never,
      admin: { position: 'sidebar', isClearable: false, description: 'Türkçesi taslaksa haber hiçbir dilde görünmez.' },
    },
    { name: 'publishOn', label: 'Yayın zamanı', type: 'date', required: true, index: true, defaultValue: () => new Date().toISOString(), admin: { position: 'sidebar', date: { pickerAppearance: 'dayAndTime', displayFormat: 'dd.MM.yyyy HH:mm' }, description: 'İleri bir zaman seçersen haber o zaman kendiliğinden görünür.' } },
    { name: 'category', label: 'Tür', type: 'select', required: true, defaultValue: 'association', options: optionsOf(CATEGORIES), admin: { position: 'sidebar', isClearable: false } },
  ],
};
