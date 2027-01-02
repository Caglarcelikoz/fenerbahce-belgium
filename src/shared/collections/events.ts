import { APIError, type CollectionBeforeDeleteHook, type CollectionConfig, type Field } from 'payload';
import { inArea, may, nobody } from '@/shared/access';
import { MOST_PLACES, REGISTRATION_STATES } from '@/shared/events/events';
import { optionsOf } from '@/shared/members/labels';
import { bodyField, descriptionField, photoField, preview, stateField, titleField } from './publishing';
import { questionsField } from './questions';
import { refreshSite } from './site';

const clock = { pickerAppearance: 'dayAndTime', displayFormat: 'dd.MM.yyyy HH:mm', timeIntervals: 15 } as const;
const whole = (value: unknown, least: number, most: number) => Number.isInteger(value) && Number(value) >= least && Number(value) <= most;

const keepRegistrations: CollectionBeforeDeleteHook = async ({ req, id }) => {
  const { totalDocs } = await req.payload.count({ collection: 'event-registrations', where: { event: { equals: id } }, req });
  if (totalDocs) throw new APIError('Bu etkinliğe kaydolanlar var, bu yüzden silinemez. Siteden kaldırmak için durumunu taslak yap.', 400, null, true);
};

/** Text and poster belong to the content; who comes is for the board, see `EventRegistrations`. */
export const Events: CollectionConfig = {
  slug: 'events',
  labels: { singular: 'Etkinlik', plural: 'Etkinlikler' },
  defaultSort: '-startsAt',
  ...inArea('content'),
  admin: {
    group: 'İçerik', hideAPIURL: true, useAsTitle: 'title', defaultColumns: ['title', 'photo', 'startsAt', 'place', 'languages'],
    description: 'Derneğin etkinlikleri. Her dilin kendi taslağı ve yayını vardır. Kimlerin kaydolduğunu yönetim, Yönetim bölümündeki Etkinlik kayıtları sayfasında görür.',
    preview: preview('events'),
  },
  hooks: { afterChange: [refreshSite], beforeDelete: [keepRegistrations], afterDelete: [refreshSite] },
  fields: [
    titleField,
    photoField('Etkinliğin afişi. Dik fotoğraflar en iyi durur; başlık ve tarih üzerine yazılır. Önemli yeri, fotoğrafı düzenlerken odak noktasıyla seçersin.'),
    bodyField,
    questionsField('Kaydolurken sorulur, örneğin yemek seçimi. Kapatılan soru formda görünmez, eski cevaplar kalır.'),
    descriptionField,
    stateField('events', 'Türkçesi taslaksa etkinlik hiçbir dilde görünmez.'),
    { name: 'startsAt', label: 'Başlangıç', type: 'date', required: true, index: true, admin: { position: 'sidebar', date: clock } },
    { name: 'place', label: 'Yer', type: 'text', required: true, maxLength: 100, admin: { position: 'sidebar', description: 'Örnek: Dernek lokali, Brüksel' } },
    { name: 'address', label: 'Adres', type: 'text', maxLength: 200, admin: { position: 'sidebar', description: 'Sokak, numara ve şehir. Yazarsan sitede yol tarifi düğmesi çıkar.' } },
    { name: 'match', label: 'Maç', type: 'relationship', relationTo: 'matches', index: true, admin: { position: 'sidebar', allowCreate: false, allowEdit: false, description: 'Etkinlik bir maç içinse, örneğin birlikte izleme veya otobüs.' } },
    { name: 'registration', label: 'Siteden kayıt alınsın', type: 'checkbox', defaultValue: true, admin: { position: 'sidebar', description: 'Kayıt, etkinlik başlayınca kendiliğinden kapanır.' } },
    { name: 'membersOnly', label: 'Yalnızca aktif üyeler', type: 'checkbox', defaultValue: false, admin: { position: 'sidebar' } },
    ...([
      { name: 'capacity', label: 'Kontenjan (kişi)', type: 'number', min: 1, validate: (value: unknown) => value === null || value === undefined || whole(value, 1, 10_000) || '1 ile 10.000 arasında bir sayı yaz.', admin: { position: 'sidebar', description: 'Boşsa sınır yoktur. Dolunca yeni gelenler yedek listeye yazılır.' } },
      { name: 'perPerson', label: 'Bir kayıtta en çok kaç kişi', type: 'number', required: true, defaultValue: 4, validate: (value: unknown) => whole(value, 1, MOST_PLACES) || `1 ile ${MOST_PLACES} arasında bir sayı yaz.`, admin: { position: 'sidebar' } },
      { name: 'price', label: 'Kişi başı ücret (€)', type: 'number', defaultValue: 0, validate: (value: unknown) => value === null || value === undefined || (Number(value) >= 0 && Number(value) <= 10_000 && Math.abs(Number(value) * 100 - Math.round(Number(value) * 100)) < 1e-6) || 'Tutarı 12 veya 12.50 gibi yaz.', admin: { position: 'sidebar', step: 0.01, description: '0 ise ücretsiz. Değişiklik yalnızca yeni kayıtlar için geçerlidir.' } },
    ] as Field[]),
    {
      name: 'cancelUntil', label: 'Son iptal zamanı', type: 'date', admin: { position: 'sidebar', date: clock, description: 'Katılımcı bu zamana kadar kendisi iptal edebilir. Boşsa etkinlik başlayana kadar.' },
      validate: (value: unknown, { data }: { data: { startsAt?: string | Date } }) => !value || !data.startsAt || new Date(value as string) <= new Date(data.startsAt) || 'İptal zamanı etkinlikten sonra olamaz.',
    } as Field,
  ],
};

/** One registration, for one or more people. Written only by `shared/events`; the board sees it on its own page. */
export const EventRegistrations: CollectionConfig = {
  slug: 'event-registrations',
  labels: { singular: 'Etkinlik kaydı', plural: 'Etkinlik kayıtları' },
  defaultSort: 'id',
  admin: { hidden: true, useAsTitle: 'name' }, // has its own page
  custom: { area: 'door' },
  access: { create: nobody, read: may('door', 'view'), update: nobody, delete: nobody },
  fields: [
    { name: 'event', label: 'Etkinlik', type: 'relationship', relationTo: 'events', required: true, index: true },
    { name: 'member', label: 'Üye', type: 'relationship', relationTo: 'members', index: true }, // empty for a guest
    { name: 'name', label: 'Ad soyad', type: 'text', required: true },
    { name: 'email', label: 'E-posta', type: 'text' }, // of a guest it goes 24 months after their last event
    { name: 'language', label: 'Dil', type: 'text', required: true },
    { name: 'registeredBy', label: 'Kaydeden aile üyesi', type: 'relationship', relationTo: 'members' }, // may see and pay it too
    { name: 'places', label: 'Kişi sayısı', type: 'number', required: true },
    { name: 'state', label: 'Durum', type: 'select', required: true, index: true, options: optionsOf(REGISTRATION_STATES) },
    // The price of that day, so another price later changes nothing for who is already in.
    { name: 'amount', label: 'Tutar', type: 'number', required: true, defaultValue: 0 },
    { name: 'paidOn', label: 'Ödendi', type: 'date' },
    { name: 'answers', label: 'Cevaplar', type: 'array', fields: [{ name: 'question', label: 'Soru', type: 'text', required: true }, { name: 'answer', label: 'Cevap', type: 'textarea', required: true }] },
    { name: 'code', label: 'Giriş kodu', type: 'text', required: true, unique: true, access: { read: nobody } },
    { name: 'source', type: 'text', index: true, access: { read: nobody } },
  ],
};
