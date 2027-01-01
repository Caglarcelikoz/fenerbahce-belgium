import { APIError, type CollectionConfig, type Field, type PayloadRequest } from 'payload';
import { inArea, may, nobody } from '@/shared/access';
import { optionsOf } from '@/shared/members/labels';
import { CONTRIBUTION_STATES } from '@/shared/sponsors/contributions';
import { checkLink, isOwnPage } from '@/shared/site-settings/links';
import { refreshSite, translated } from './site';

const order: Field = { name: 'position', label: 'Sıra', type: 'number', required: true, defaultValue: 10, min: 0, max: 999, index: true, admin: { position: 'sidebar', step: 1, description: 'Küçük sayı önce gelir: 10, 20, 30…' } };
const visible: Field = { name: 'visible', label: 'Sitede görünsün', type: 'checkbox', defaultValue: true, admin: { position: 'sidebar' } };

/** What was pledged and paid is money history, so its sponsor stays. Hiding one is always possible. */
async function refuseWhenKnown(req: PayloadRequest, id: number) {
  const where = { sponsor: { equals: id } };
  const [contributions, benefits] = await Promise.all([req.payload.count({ collection: 'sponsor-contributions', where, req }), req.payload.count({ collection: 'benefits', where, req })]);
  if (contributions.totalDocs) throw new APIError('Bu sponsorun ödeme kaydı var, bu yüzden silinemez. “Sitede görünsün” işaretini kaldır.', 400, null, true);
  if (benefits.totalDocs) throw new APIError('Bu sponsora bağlı bir üye avantajı var. Önce onu sil ya da başka bir sponsora bağla.', 400, null, true);
}

/** What visitors see of a sponsor. The money is somewhere else, where an editor cannot come. */
export const Sponsors: CollectionConfig = {
  slug: 'sponsors',
  labels: { singular: 'Sponsor', plural: 'Sponsorlar' },
  defaultSort: 'position',
  ...inArea('content'),
  admin: {
    group: 'İçerik', hideAPIURL: true, useAsTitle: 'name', defaultColumns: ['name', 'logo', 'sector', 'position', 'visible'],
    description: 'Sitedeki sponsor panosunda görünen firmalar. Tutarlar ve ödemeler Yönetim bölümündedir.',
  },
  hooks: { afterChange: [refreshSite], afterDelete: [refreshSite], beforeDelete: [({ id, req }) => refuseWhenKnown(req, Number(id))] },
  fields: [
    { name: 'name', label: 'Firma', type: 'text', required: true, maxLength: 80 },
    { name: 'logo', label: 'Logo', type: 'upload', relationTo: 'photos', admin: { components: { Cell: '/portal/cms/cells#PhotoCell' }, description: 'PNG veya SVG en iyisidir. Logo beyaz zemin üzerinde görünür. Logosu yoksa firmanın adı görünür. Logoyu kullanmak için izin al.' } },
    { type: 'row', fields: [translated({ name: 'sector', label: 'Sektör', maxLength: 60, admin: { width: '50%', description: 'Örnek: Restoran' } }), { name: 'city', label: 'Şehir', type: 'text', maxLength: 60, admin: { width: '50%' } }] },
    { name: 'link', label: 'Web sitesi', type: 'text', maxLength: 300, validate: (value: unknown) => !value || (typeof value === 'string' && !isOwnPage(value) && checkLink(value) === true) || 'https:// ile başlayan tam adresi yaz.', admin: { description: 'https:// ile başlar. Boş kalabilir.' } },
    { name: 'text', label: 'Kısa tanıtım', type: 'textarea', localized: true, maxLength: 160, admin: { rows: 2, description: 'Logonun altında görünür. Boş kalabilir.' } },
    order,
    visible,
  ],
};

export const Benefits: CollectionConfig = {
  slug: 'benefits',
  labels: { singular: 'Üye avantajı', plural: 'Üye avantajları' },
  defaultSort: 'position',
  ...inArea('content'),
  admin: {
    group: 'İçerik', hideAPIURL: true, useAsTitle: 'big', defaultColumns: ['big', 'sponsor', 'position', 'visible'],
    description: 'Üye kartıyla bir sponsorda kazanılan indirim veya avantaj. Sponsoru gizlenen avantaj da görünmez.',
  },
  hooks: { afterChange: [refreshSite], afterDelete: [refreshSite] },
  fields: [
    { name: 'sponsor', label: 'Sponsor', type: 'relationship', relationTo: 'sponsors', required: true, index: true },
    translated({ name: 'big', label: 'Avantaj', maxLength: 20, admin: { description: 'Büyük yazılır. Örnek: %10 veya 50 €' } }),
    translated({ name: 'text', label: 'Açıklama', maxLength: 160, admin: { description: 'Örnek: Hafta sonu kahvaltısında' } }),
    order,
    visible,
  ],
};

/** What a sponsor promised for a year, and whether it came in. Written only by the page Sponsor ödemeleri. */
export const SponsorContributions: CollectionConfig = {
  slug: 'sponsor-contributions',
  labels: { singular: 'Sponsor ödemesi', plural: 'Sponsor ödemeleri' },
  defaultSort: '-year',
  admin: { hidden: true }, // has its own page
  custom: { area: 'payments' },
  access: { create: nobody, read: may('payments', 'view'), update: nobody, delete: nobody },
  fields: [
    { name: 'sponsor', label: 'Sponsor', type: 'relationship', relationTo: 'sponsors', required: true, index: true },
    { name: 'year', label: 'Yıl', type: 'number', required: true, index: true },
    { name: 'amount', label: 'Tutar', type: 'number', required: true, min: 0 },
    { name: 'state', label: 'Durum', type: 'select', required: true, defaultValue: 'pledged', options: optionsOf(CONTRIBUTION_STATES) },
    { name: 'paidOn', label: 'Ödeme tarihi', type: 'date' },
    { name: 'agreed', label: 'Karşılığında', type: 'text', maxLength: 200 },
  ],
};
