import { APIError, type CollectionConfig, type PayloadRequest } from 'payload';
import { inArea } from '@/shared/access';
import type { Translated } from '@/shared/languages/languages';
import { type Addressed, freeAddress, oldAfter } from '@/shared/pages/addresses';
import { type MenuName, menuOf, MENUS, putInMenu } from '@/shared/pages/menu';
import { bodyField, descriptionField, photoField, preview, stateField, titleField } from './publishing';
import { refreshSite } from './site';

declare module 'payload' {
  interface RequestContext {
    /** The menu chosen on the screen of a page. Kept in the menus, not in the page. */
    pageMenu?: MenuName | 'none';
  }
}

const others = async (req: PayloadRequest, id?: number | string) =>
  (await req.payload.find({ collection: 'pages', where: id ? { id: { not_equals: id } } : {}, pagination: false, depth: 0, select: { address: true, oldAddresses: true } })).docs as Addressed[];

export const Pages: CollectionConfig = {
  slug: 'pages',
  labels: { singular: 'Sayfa', plural: 'Sayfalar' },
  defaultSort: 'address',
  disableDuplicate: true, // an address belongs to one page
  ...inArea('content'),
  admin: {
    group: 'İçerik', hideAPIURL: true, useAsTitle: 'title', defaultColumns: ['title', 'photo', 'address', 'menu', 'languages'],
    description: 'Hakkımızda, tüzük ve gizlilik gibi kalıcı sayfalar. Her dilin kendi taslağı ve yayını vardır. Önizleme, son kaydettiğin hâli gösterir.',
    preview: preview('pages'),
  },
  hooks: {
    beforeChange: [
      async ({ data, originalDoc, req, context }) => {
        context.pageMenu = data.menu === (originalDoc?.menu ?? 'none') ? undefined : data.menu; // only a choice made now changes a menu
        // Emptied, or a new page: the address comes from the title.
        const wish = (data.address ?? originalDoc?.address) || data.title || originalDoc?.title || '';
        const address = wish === originalDoc?.address ? wish : freeAddress(wish, await others(req, originalDoc?.id));
        return { ...data, address, oldAddresses: originalDoc ? oldAfter(originalDoc, address) : [] };
      },
    ],
    afterChange: [
      async ({ doc, req, context }) => {
        // The title in every language, as it is now: the change itself is not finished yet, so this one comes from `doc`.
        const saved = await req.payload.findByID({ collection: 'pages', id: doc.id, locale: 'all', depth: 0, disableErrors: true, select: { title: true } });
        const titles = { ...(saved?.title as Translated), [req.locale as string]: doc.title } as Translated;
        await putInMenu(req, { ...doc, titles }, context.pageMenu);
        return { ...doc, menu: await menuOf(req.payload, doc) }; // `doc` was read before the menu changed, and the screen goes on with it
      },
      refreshSite,
    ],
    beforeDelete: [
      async ({ id, req }) => {
        const page = await req.payload.findByID({ collection: 'pages', id, depth: 0, disableErrors: true });
        const menu = page ? await menuOf(req.payload, page) : 'none';
        if (menu !== 'none') throw new APIError(`Bu sayfa sitedeki menüde duruyor (${MENUS[menu]}). Önce “Menüde göster” alanını “Hayır” yapıp kaydet, sonra sil.`, 400, null, true);
      },
    ],
    afterDelete: [refreshSite],
  },
  fields: [
    titleField,
    photoField('Sayfanın üstünde geniş görünür. Yatay fotoğraflar en iyi durur. Boş bırakabilirsin.'),
    bodyField,
    { name: 'documents', label: 'Belgeler (PDF)', type: 'upload', relationTo: 'documents', hasMany: true, maxRows: 10, admin: { isSortable: true, description: 'Metnin altında indirilecek belge olarak görünür. Örnek: tüzük.' } },
    { name: 'story', label: '20 yılın hikâyesini bu sayfanın altında göster', type: 'checkbox', defaultValue: false },
    descriptionField,
    stateField('pages', 'Türkçesi taslaksa sayfa hiçbir dilde görünmez ve menüde de gizlenir.'),
    { name: 'address', label: 'Adres: /sayfa/…', type: 'text', unique: true, index: true, maxLength: 80, admin: { position: 'sidebar', description: 'Boş bırakırsan başlıktan oluşur. Değiştirirsen eski bağlantılar çalışmaya devam eder.' } },
    { name: 'oldAddresses', type: 'json', admin: { hidden: true } },
    {
      name: 'menu', label: 'Menüde göster', type: 'select', virtual: true, options: [{ value: 'none', label: 'Hayır' }, ...Object.entries(MENUS).map(([value, label]) => ({ value, label }))], defaultValue: 'none',
      admin: { position: 'sidebar', isClearable: false, readOnly: false, disableListFilter: true, description: 'Menünün sonuna eklenir. Sırayı bir yönetici Menüler sayfasında değiştirir.' },
      hooks: { afterRead: [({ data, req }) => (data?.address ? menuOf(req.payload, data as Addressed) : 'none')] },
    },
  ],
};
