import {
  BlockquoteFeature, BlocksFeature, BoldFeature, FixedToolbarFeature, HeadingFeature, HorizontalRuleFeature, ItalicFeature, lexicalEditor, LinkFeature, OrderedListFeature,
  ParagraphFeature, UnderlineFeature, UnorderedListFeature, UploadFeature,
} from '@payloadcms/richtext-lexical';
import type { Block, Field } from 'payload';
import { checkLink } from '@/shared/site-settings/links';
import { tableOf, videoOf } from './nodes';

const LINK_HELP = 'Sitedeki bir sayfa: /haberler. Başka bir site: https://…';
const link: Field = { name: 'url', label: 'Bağlantı', type: 'text', required: true, validate: checkLink, admin: { description: LINK_HELP } };

const blocks: Block[] = [
  {
    slug: 'video', labels: { singular: 'YouTube videosu', plural: 'YouTube videoları' },
    fields: [
      { name: 'url', label: 'Videonun YouTube adresi', type: 'text', required: true, validate: (value: unknown) => !!videoOf(value) || 'Bir YouTube adresi yapıştır: https://www.youtube.com/watch?v=…', admin: { description: 'Video, ziyaretçi dokununca yüklenir. Böylece sayfa hızlı kalır ve çerez kullanılmaz.' } },
      { name: 'title', label: 'Videoda ne var?', type: 'text', required: true, maxLength: 120 },
    ],
  },
  {
    slug: 'button', labels: { singular: 'Düğme', plural: 'Düğmeler' },
    fields: [{ name: 'label', label: 'Düğmedeki yazı', type: 'text', required: true, maxLength: 40 }, link],
  },
  {
    slug: 'table', labels: { singular: 'Tablo', plural: 'Tablolar' },
    fields: [
      { name: 'cells', label: 'Tablo', type: 'textarea', required: true, admin: { rows: 8, description: 'Excel’den kopyalayıp buraya yapıştır. Ya da her satırı yeni bir satıra yaz ve sütunları | ile ayır: Takım | Puan' }, validate: (value: unknown) => tableOf(value).some((row) => row.length > 1) || 'En az iki sütun olmalı. Sütunları | ile ayır.' },
      { name: 'header', label: 'İlk satır başlık', type: 'checkbox', defaultValue: true },
    ],
  },
];

const photo = UploadFeature({ enabledCollections: ['photos'], collections: { photos: { fields: [{ name: 'caption', label: 'Fotoğrafın altındaki yazı', type: 'text', maxLength: 200 }] } } });
/** The editor calls it "upload", which says nothing about a photo. */
const photoFeature: typeof photo = { ...photo, feature: async (given) => ({ ...(typeof photo.feature === 'function' ? await photo.feature(given) : photo.feature), i18n: { tr: { label: 'Fotoğraf' } } }) };

/** The one editor for news, events and pages. No colours, fonts, sizes or alignment: whatever is written fits the site. */
export const richTextEditor = lexicalEditor({
  features: [
    FixedToolbarFeature(),
    ParagraphFeature(), HeadingFeature({ enabledHeadingSizes: ['h2', 'h3'] }), BoldFeature(), ItalicFeature(), UnderlineFeature(), UnorderedListFeature(), OrderedListFeature(), BlockquoteFeature(), HorizontalRuleFeature(),
    LinkFeature({
      enabledCollections: [],
      fields: ({ defaultFields }) => [...defaultFields.filter(({ name }) => name === 'text'), { name: 'linkType', type: 'text', defaultValue: 'custom', admin: { hidden: true } }, link],
    }),
    photoFeature,
    BlocksFeature({ blocks }),
  ],
});
