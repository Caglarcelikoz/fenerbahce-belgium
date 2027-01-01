import { type CollectionConfig, ValidationError } from 'payload';
import { inArea } from '@/shared/access';
import { MAIN } from '@/shared/languages/languages';
import { LARGEST_PHOTO, photoLink, removePhoto, savePhoto } from '@/shared/files/site-photos';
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
    group: 'İçerik', hideAPIURL: true, useAsTitle: 'alt', defaultColumns: ['filename', 'alt', 'createdAt'], listSearchableFields: ['alt', 'filename'],
    description: 'Sitede kullanılan fotoğraflar. Telefondan çekilen fotoğrafı olduğu gibi yükleyebilirsin. Kişilerin tanındığı fotoğraflarda önce izin al, çocuklarda velisinden.',
  },
  upload: {
    disableLocalStorage: true, mimeTypes: ['image/jpeg', 'image/png', 'image/webp'], crop: false, focalPoint: true, bulkUpload: false, pasteURL: false, cacheTags: false, displayPreview: true,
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
        if (!saved) throw new ValidationError({ errors: [{ path: 'file', message: 'Bu dosya bir fotoğraf değil veya bozuk. JPEG, PNG veya WebP seç.' }] });
        return { ...data, ...saved };
      },
    ],
    afterChange: [refreshSite, async ({ doc, previousDoc }) => { if (keyOf(previousDoc) !== keyOf(doc)) await forget(keyOf(previousDoc)); }],
    afterDelete: [refreshSite, async ({ doc }) => forget(keyOf(doc))],
  },
  fields: [
    {
      name: 'alt', label: 'Fotoğrafta ne görünüyor?', type: 'text', localized: true, maxLength: 200,
      // A new photo always gets a description, whatever language the editor works in. After that only Turkish may not be emptied.
      validate: (value: unknown, { operation, req }: { operation?: string; req: { locale?: string | null } }) => !!value || (operation !== 'create' && (req.locale ?? MAIN) !== MAIN) || 'Fotoğrafta ne göründüğünü kısaca yaz.',
      admin: { description: 'Göremeyenlere okunur ve Google’a yardım eder. Örnek: “Lokalde maç izleyen taraftarlar”.' },
    },
    { name: 'smaller', type: 'ui', admin: { components: { Field: '/portal/cms/smaller-photo#SmallerPhoto' } } },
    { name: 'key', type: 'text', admin: { hidden: true } },
    { name: 'url', type: 'text', hooks: { afterRead: [({ data }) => (keyOf(data) ? photoLink(keyOf(data)!, LARGEST_PHOTO) : null)] } },
  ],
};
