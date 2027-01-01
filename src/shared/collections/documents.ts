import { type CollectionConfig, ValidationError } from 'payload';
import { inArea } from '@/shared/access';
import { documentLink, removeDocument, saveDocument } from '@/shared/files/site-documents';
import { refuseWhenUsed, usesOfDocument } from '@/shared/files/uses';
import { refreshSite, translated } from './site';

const keyOf = (doc: unknown) => (doc as { key?: string | null } | undefined)?.key;

async function forget(key: string | null | undefined) {
  if (key) await removeDocument(key).catch((error) => console.error(`Document ${key} stays in storage:`, error));
}

/** PDF files for visitors. Everyone may open these; documents of members are private files. */
export const Documents: CollectionConfig = {
  slug: 'documents',
  labels: { singular: 'Belge', plural: 'Belgeler' },
  defaultSort: '-createdAt',
  ...inArea('content'),
  admin: {
    group: 'İçerik', hideAPIURL: true, useAsTitle: 'name', defaultColumns: ['name', 'filename', 'createdAt'], listSearchableFields: ['name', 'filename'],
    description: 'Sitede herkesin açabildiği PDF belgeleri, örneğin tüzük. Üyelerin bilgilerini içeren bir belgeyi buraya yükleme.',
  },
  upload: { disableLocalStorage: true, mimeTypes: ['application/pdf'], crop: false, focalPoint: false, bulkUpload: false, pasteURL: false, cacheTags: false },
  hooks: {
    beforeChange: [
      async ({ data, req }) => {
        if (!req.file) return data;
        const key = await saveDocument(req.file.data, req.file.name);
        if (!key) throw new ValidationError({ errors: [{ path: 'file', message: 'Bu dosya bir PDF değil. Word belgesini önce PDF olarak kaydet.' }] });
        return { ...data, key };
      },
    ],
    afterChange: [refreshSite, async ({ doc, previousDoc }) => { if (keyOf(previousDoc) !== keyOf(doc)) await forget(keyOf(previousDoc)); }],
    beforeDelete: [async ({ id, req }) => refuseWhenUsed(await usesOfDocument(req, Number(id)), 'Bu belge')],
    afterDelete: [refreshSite, async ({ doc }) => forget(keyOf(doc))],
  },
  fields: [
    translated({ name: 'name', label: 'Belgenin adı', maxLength: 120, admin: { description: 'Sitede bu ad görünür. Örnek: “Tüzük 2026 (PDF)”.' } }),
    { name: 'size', type: 'ui', admin: { components: { Field: '/portal/cms/file-size#FileSize' } } },
    { name: 'uses', type: 'ui', admin: { disableListColumn: true, components: { Field: '/portal/cms/uses#Uses' } } },
    { name: 'key', type: 'text', admin: { hidden: true } },
    { name: 'url', type: 'text', hooks: { afterRead: [({ data }) => (keyOf(data) ? documentLink(keyOf(data)!) : null)] } },
  ],
};
