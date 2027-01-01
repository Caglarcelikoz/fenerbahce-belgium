import { APIError, type CollectionConfig, type Field } from 'payload';
import { inArea, nobody } from '@/shared/access';
import { isClubLink, isHeadlineLink } from '@/shared/club-news/feed';
import { refreshSite, siteGlobal } from './site';

/** Only our own code fills these in. */
const ours = { access: { create: nobody, update: nobody } };
const ORIGINS = { hand: 'Elle eklendi', source: 'Otomatik' } as const;

/** Headlines of fenerbahce.org: title, day and link. Never the text or a picture of an article. */
export const ClubNews: CollectionConfig = {
  slug: 'club-news',
  labels: { singular: 'Kulüp haberi', plural: 'Kulüp haberleri' },
  defaultSort: ['-featured', '-publishedOn'],
  ...inArea('content'),
  admin: {
    group: 'İçerik', hideAPIURL: true, useAsTitle: 'title', defaultColumns: ['title', 'publishedOn', 'featured', 'visible', 'origin'],
    description: 'fenerbahce.org’daki haberlerin başlıkları. Her gün otomatik alınır, sen de ekleyebilirsin. Haberin metnini veya fotoğrafını kopyalama. Otomatik gelen başlıklar 60 gün sonra silinir; öne çıkardıkların kalır.',
    components: { beforeListTable: ['/portal/cms/club-source#ClubSourceState'] },
  },
  hooks: {
    afterChange: [refreshSite], afterDelete: [refreshSite],
    beforeDelete: [async ({ id, req }) => {
      const { origin } = await req.payload.findByID({ collection: 'club-news', id, depth: 0, req, select: { origin: true } });
      if (req.user && origin === 'source') throw new APIError('Otomatik gelen bir başlık silinirse ertesi gün geri gelir. “Sitede görünsün” işaretini kaldır.', 400, null, true);
    }],
  },
  fields: [
    { name: 'title', label: 'Başlık', type: 'text', required: true, maxLength: 200 },
    {
      name: 'link', label: 'Bağlantı', type: 'text', required: true, maxLength: 2000, admin: { description: 'Haberin fenerbahce.org’daki adresi.' },
      validate: (value: unknown) => (typeof value === 'string' && (isClubLink(value) || isHeadlineLink(value))) || 'https://www.fenerbahce.org/ ile başlayan adresi yaz.',
    },
    { name: 'publishedOn', label: 'Tarih', type: 'date', required: true, index: true, defaultValue: () => new Date().toISOString(), admin: { position: 'sidebar', date: { pickerAppearance: 'dayOnly', displayFormat: 'dd.MM.yyyy' } } },
    { name: 'featured', label: 'Öne çıkar', type: 'checkbox', defaultValue: false, admin: { position: 'sidebar', description: 'Listenin en üstünde kalır.' } },
    { name: 'visible', label: 'Sitede görünsün', type: 'checkbox', defaultValue: true, admin: { position: 'sidebar' } },
    { name: 'origin', label: 'Kaynak', type: 'select', required: true, defaultValue: 'hand', options: Object.entries(ORIGINS).map(([value, label]) => ({ value, label })), ...ours, admin: { position: 'sidebar', readOnly: true } },
    { name: 'guid', type: 'text', unique: true, ...ours, admin: { hidden: true } },
  ],
};

const time = (name: string, label: string): Field => ({ name, label, type: 'date', ...ours, admin: { readOnly: true, date: { pickerAppearance: 'dayAndTime', displayFormat: 'dd.MM.yyyy HH:mm' } } });

/** The switch of the source. The row is there from the start, see the migration. */
export const ClubNewsSource = siteGlobal('settings', {
  slug: 'club-news-source',
  label: 'Kulüp haber kaynağı',
  admin: { group: 'Site ayarları', description: 'Başlıklar günde bir kez Google Haberler’den alınır. Google bu kullanıma izin vermiyor; bir uyarı gelirse burada hemen kapat.' },
  fields: [
    { name: 'active', label: 'Başlıkları otomatik al', type: 'checkbox', defaultValue: true, admin: { description: 'Kapatınca yeni başlık alınmaz ve otomatik gelenler siteden kalkar. Elle eklediklerin kalır.' } },
    { type: 'row', fields: [time('checkedAt', 'Son deneme'), time('succeededAt', 'Son başarılı güncelleme')] },
  ],
});
