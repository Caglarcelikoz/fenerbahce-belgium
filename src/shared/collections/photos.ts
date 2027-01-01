import { type CollectionConfig, ValidationError } from 'payload';
import { inArea } from '@/shared/access';
import { MAIN } from '@/shared/languages/languages';
import { LARGEST_PHOTO, photoLink, removePhoto, savePhoto } from '@/shared/files/site-photos';
import { refuseWhenUsed, usesOfPhoto } from '@/shared/files/uses';
import { refreshSite } from './site';

const keyOf = (doc: unknown) => (doc as { key?: string | null } | undefined)?.key;

/** Files go after the change is saved. One that stays behind costs nothing and shows nowhere. */
async function forget(key: string | null | undefined) {
  if (key) await removePhoto(key).catch((error) => console.error(`Photo ${key} stays in storage:`, error));
}

/** The photos of the site. Everyone may see these; photos of members are private files. */
export const Photos: CollectionConfig = {
  slug: 'photos',
  labels: { singular: 'Fotoğraf', plural: 'Fotoğraflar' },
  defaultSort: '-createdAt',
  ...inArea('content'),
  admin: {
    group: 'İçerik', hideAPIURL: true, useAsTitle: 'alt', defaultColumns: ['filename', 'alt', 'people', 'createdAt'], listSearchableFields: ['alt', 'filename'],
    description: 'Sitede kullanılan fotoğraflar. Telefondan çekilen fotoğrafı olduğu gibi yükleyebilirsin. Kişilerin tanındığı fotoğraflarda önce izin al, çocuklarda velisinden.',
  },
  upload: {
    disableLocalStorage: true, mimeTypes: ['image/jpeg', 'image/png', 'image/webp', 'image/svg+xml'], crop: false, focalPoint: true, bulkUpload: false, pasteURL: false, cacheTags: false, displayPreview: true,
    adminThumbnail: ({ doc }) => (keyOf(doc) ? photoLink(keyOf(doc)!, 480) : null),
  },
  hooks: {
    beforeOperation: [
      // Payload would fetch the photo again and cut it, also when only the point to keep in view changed. That point is all we need.
      ({ args, operation, req }) => {
        const { focalPoint } = (req.query?.uploadEdits ?? {}) as { focalPoint?: Partial<Record<'x' | 'y', unknown>> };
        const [x, y] = [Number(focalPoint?.x), Number(focalPoint?.y)];
        if ((operation === 'create' || operation === 'update') && args.data && [x, y].every((part) => part >= 0 && part <= 100)) Object.assign(args.data, { focalX: Math.round(x), focalY: Math.round(y) });
        if (req.query) delete req.query.uploadEdits;
        return args;
      },
    ],
    beforeChange: [
      async ({ data, req }) => {
        if (!req.file) return data;
        const saved = await savePhoto(req.file.data);
        if (!saved) throw new ValidationError({ errors: [{ path: 'file', message: 'Bu dosya bir fotoğraf değil veya bozuk. JPEG, PNG, WebP veya SVG seç.' }] });
        return { ...data, ...saved };
      },
    ],
    afterChange: [refreshSite, async ({ doc, previousDoc }) => { if (keyOf(previousDoc) !== keyOf(doc)) await forget(keyOf(previousDoc)); }],
    beforeDelete: [async ({ id, req }) => refuseWhenUsed(await usesOfPhoto(req, Number(id)), 'Bu fotoğraf')],
    afterDelete: [refreshSite, async ({ doc }) => forget(keyOf(doc))],
  },
  fields: [
    {
      name: 'alt', label: 'Fotoğrafta ne görünüyor?', type: 'text', localized: true, maxLength: 200,
      // A new photo always gets a description, whatever language the editor works in. After that only Turkish may not be emptied.
      validate: (value: unknown, { operation, req }: { operation?: string; req: { locale?: string | null } }) => !!value || (operation !== 'create' && (req.locale ?? MAIN) !== MAIN) || 'Fotoğrafta ne göründüğünü kısaca yaz.',
      admin: { description: 'Göremeyenlere okunur ve Google’a yardım eder. Örnek: “Lokalde maç izleyen taraftarlar”.' },
    },
    {
      name: 'people', label: 'Tanınan kişi var mı?', type: 'select', options: [{ value: 'none', label: 'Hayır' }, { value: 'adults', label: 'Evet, yetişkinler' }, { value: 'children', label: 'Evet, çocuk da var' }],
      admin: { description: 'Uzaktan çekilmiş bir kalabalık sayılmaz.' },
    },
    {
      name: 'consent', label: 'Görünen kişilerden izin alındı', type: 'checkbox', defaultValue: false,
      // Without this a photo of a child cannot be saved, so it can never reach the site by accident.
      validate: (value: unknown, { data }: { data: { people?: string | null } }) => data.people !== 'children' || value === true || 'Çocuğun göründüğü fotoğraf için velisinin izni gerekir. İzin yoksa fotoğrafı yükleme.',
      admin: { condition: (data) => data.people === 'adults' || data.people === 'children', description: 'Çocuklarda izni velisi verir.' },
    },
    { name: 'consentNote', label: 'İzni kim, ne zaman verdi?', type: 'text', maxLength: 200, admin: { condition: (data) => data.people === 'adults' || data.people === 'children', description: 'Yalnızca yönetim görür. Örnek: “Annesi, WhatsApp, 12.01.2027”.' } },
    { name: 'uses', type: 'ui', admin: { disableListColumn: true, components: { Field: '/portal/cms/uses#Uses' } } },
    { name: 'smaller', type: 'ui', admin: { components: { Field: '/portal/cms/smaller-photo#SmallerPhoto' } } },
    { name: 'key', type: 'text', admin: { hidden: true } },
    { name: 'url', type: 'text', hooks: { afterRead: [({ data }) => (keyOf(data) ? photoLink(keyOf(data)!, LARGEST_PHOTO) : null)] } },
  ],
};
