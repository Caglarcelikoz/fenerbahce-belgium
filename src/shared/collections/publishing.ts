import type { CollectionSlug, Field, Validate } from 'payload';
import { isLanguage, MAIN } from '@/shared/languages/languages';
import { type Previewed, previewLink } from '@/shared/preview';
import { richTextEditor } from '@/shared/rich-text/editor';
import { wordsOf } from '@/shared/rich-text/nodes';

// What news and pages share: written per language, and published per language.

/** Turkish stands in for a missing translation, so nothing is published before it. */
const mayPublish = (collection: Previewed): Validate<string, { title?: string | null; body?: unknown }> => async (value, { data, id, req }) => {
  if (value !== 'published') return true;
  if (!data.title?.trim() || !wordsOf(data.body)) return 'Yayınlamadan önce bu dilde başlığı ve metni yaz.';
  if ((req.locale ?? MAIN) === MAIN) return true;
  const turkish = id ? await req.payload.findByID({ collection, id, locale: MAIN, depth: 0, disableErrors: true, select: { state: true } }) : null; // without `req`: reading with it would change the language this save is written in
  return turkish?.state === 'published' || 'Önce Türkçe metni yayınla. Diğer dillerde çevirisi olmayan yerde Türkçe metin görünür.';
};

export const titleField: Field = { name: 'title', label: 'Başlık', type: 'text', localized: true, maxLength: 120 };
export const bodyField: Field = { name: 'body', label: 'Metin', type: 'richText', localized: true, editor: richTextEditor };
export const descriptionField: Field = { name: 'description', label: 'Google açıklaması', type: 'textarea', localized: true, maxLength: 160, admin: { rows: 2, description: 'Google’da ve paylaşılan bağlantıda görünür. Boş bırakırsan metnin başı kullanılır.' } };
export const photoField = (description: string): Field => ({ name: 'photo', label: 'Fotoğraf', type: 'upload', relationTo: 'photos', admin: { components: { Cell: '/portal/cms/cells#PhotoCell' }, description } });

export const stateField = (collection: Previewed, description: string): Field => ({
  name: 'state', label: 'Bu dilde durum', type: 'select', localized: true, defaultValue: 'draft', options: [{ value: 'draft', label: 'Taslak' }, { value: 'published', label: 'Yayında' }], validate: mayPublish(collection) as never,
  admin: { position: 'sidebar', isClearable: false, description },
});

export const preview = (collection: Previewed & CollectionSlug) => (doc: Record<string, unknown>, { locale }: { locale: string }) =>
  (typeof doc.id === 'number' ? previewLink(collection, doc.id, isLanguage(locale) ? locale : MAIN) : null);
