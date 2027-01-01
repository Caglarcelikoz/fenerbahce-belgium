import type { Field, GlobalConfig, TextField } from 'payload';
import { revalidateTag } from 'next/cache';
import { may } from '@/shared/access';
import { type Language, MAIN } from '@/shared/languages/languages';
import type { Area } from '@/shared/roles/roles';
import { COLOURS, isColour } from '@/shared/site-settings/colours';
import { CONTENT_TEXT_KEYS, CONTENT_TEXTS } from '@/shared/site-settings/content-texts';
import { EVENT_TEXT_KEYS, EVENT_TEXTS } from '@/shared/site-settings/event-texts';
import { checkLink } from '@/shared/site-settings/links';
import { MEMBER_TEXT_KEYS, MEMBER_TEXTS } from '@/shared/site-settings/member-texts';
import { TEXT_GROUPS, TEXT_KEYS, type TextKey, TEXTS } from '@/shared/site-settings/texts';
import { loggedGlobal } from './log-entries';

/** What the site keeps ready carries this mark, so a change shows at once. */
export const SITE_TAG = 'site';

export const refreshSite = () => {
  try {
    revalidateTag(SITE_TAG, { expire: 0 });
  } catch {
    // A command such as the seed runs outside the site. Pages renew themselves within a minute anyway.
  }
};

export const siteGlobal = (area: Area, global: Omit<GlobalConfig, 'access' | 'custom'>): GlobalConfig =>
  loggedGlobal({ ...global, admin: { ...global.admin, hideAPIURL: true }, custom: { area }, access: { read: may(area, 'view'), update: may(area, 'edit') }, hooks: { afterChange: [refreshSite] } });

/** Turkish must be there; the others may follow later. */
export const translated = (field: Omit<TextField, 'type' | 'localized' | 'validate' | 'hasMany' | 'maxRows' | 'minRows'>, type: 'text' | 'textarea' = 'text') =>
  ({
    ...field,
    type,
    localized: true,
    validate: (value: unknown, { req }: { req: { locale?: string | null } }) => ((req.locale ?? MAIN) === MAIN && !value ? 'Türkçe metin zorunlu.' : true),
  }) as Field;

const link: Field = { name: 'link', label: 'Bağlantı', type: 'text', required: true, validate: checkLink, admin: { description: 'Sitedeki bir sayfa: /haberler. Başka bir site: https://…' } };

const menu = (name: string, label: string): Field => ({
  name,
  label,
  type: 'array',
  labels: { singular: 'Bağlantı', plural: 'Bağlantılar' },
  maxRows: 10,
  admin: { initCollapsed: true, components: { RowLabel: '/portal/cms/menu-row#MenuRow' } },
  fields: [translated({ name: 'label', label: 'Yazı' }), link, { name: 'visible', label: 'Sitede görünsün', type: 'checkbox', defaultValue: true }],
});

const colour = (name: keyof typeof COLOURS, label: string): Field => ({
  name,
  label,
  type: 'text',
  required: true,
  defaultValue: COLOURS[name],
  validate: (value: unknown) => isColour(value) || 'Rengi #FFD400 gibi yaz.',
  admin: { components: { Field: '/portal/cms/colour#Colour' } },
});

export const reviewed: Field = {
  name: 'reviewed',
  label: 'Bu dildeki metinleri kontrol ettim',
  type: 'checkbox',
  localized: true,
  admin: { position: 'sidebar', description: 'Felemenkçe, Fransızca ve İngilizce metinler taslaktır. Bir kişi okuyup düzelttikten sonra işaretle.' },
};

/** An emptied field gives the first words back. */
export const wordsField = (name: string, words: Record<Language, string>, description?: string) => ({
  name,
  label: words.tr.length > 60 ? `${words.tr.slice(0, 57)}…` : words.tr,
  type: words.tr.length > 60 ? 'textarea' : 'text',
  localized: true,
  admin: { description },
  hooks: { afterRead: [({ value, req }) => value || words[(req.locale ?? MAIN) as Language]] },
}) as Field;
const fixedText = (key: TextKey) => wordsField(key, TEXTS[key], TEXTS[key].where);

export const siteGlobals: GlobalConfig[] = [
  siteGlobal('content', {
    slug: 'home',
    label: 'Ana sayfa',
    admin: { group: 'İçerik' },
    fields: [translated({ name: 'title', label: 'Başlık' }), translated({ name: 'text', label: 'Metin' }, 'textarea'), reviewed],
  }),
  siteGlobal('content', {
    slug: 'story',
    label: '20 yılın hikâyesi',
    admin: { group: 'İçerik', description: 'Derneğin önemli anları, sırayla. “Hakkımızda” gibi bir sayfanın altında görünür. Sırayı sürükleyerek değiştirirsin.' },
    fields: [
      {
        name: 'moments', label: 'Anlar', type: 'array', labels: { singular: 'An', plural: 'Anlar' }, maxRows: 40,
        admin: { initCollapsed: true, components: { RowLabel: '/portal/cms/moment-row#MomentRow' } },
        fields: [
          { name: 'year', label: 'Yıl', type: 'text', required: true, maxLength: 9, admin: { width: '30%', description: 'Örnek: 2007' } },
          translated({ name: 'title', label: 'Başlık', maxLength: 80 }),
          translated({ name: 'text', label: 'Metin', maxLength: 600 }, 'textarea'),
          { name: 'photo', label: 'Fotoğraf', type: 'upload', relationTo: 'photos' },
          { name: 'visible', label: 'Sitede görünsün', type: 'checkbox', defaultValue: true },
        ],
      },
      reviewed,
    ],
  }),
  siteGlobal('settings', {
    slug: 'site-settings',
    label: 'Dernek ve görünüm',
    admin: { group: 'Site ayarları' },
    fields: [
      {
        type: 'tabs',
        tabs: [
          {
            label: 'Dernek',
            fields: [
              translated({ name: 'name', label: 'Sitedeki kısa ad' }),
              { name: 'legalName', label: 'Resmi ad', type: 'text', required: true },
              { name: 'legalForm', label: 'Hukuki şekil', type: 'text', maxLength: 60, admin: { description: 'Örnek: VZW. Belçika yasası resmî adın, hukuki şeklin, merkez adresinin, KBO numarasının ve RPR kaydının sitede görünmesini ister.' } },
              { name: 'address', label: 'Merkez adresi', type: 'text', maxLength: 200, admin: { description: 'Sokak, numara, posta kodu ve şehir. Her sayfanın altında ve iletişim sayfasında görünür.' } },
              { name: 'visitors', label: 'Ziyaretçiler bu adrese gelebilir', type: 'checkbox', defaultValue: true, admin: { description: 'Kapatırsan iletişim sayfasında harita ve yol tarifi görünmez.' } },
              { name: 'companyNumber', label: 'KBO numarası', type: 'text' },
              { name: 'register', label: 'RPR kaydı', type: 'text', maxLength: 80, admin: { description: 'Merkezin bulunduğu yerin mahkemesiyle birlikte. Örnek: RPR Brussel' } },
              { name: 'email', label: 'E-posta', type: 'email' },
              {
                name: 'socials', label: 'Sosyal medya', type: 'array', labels: { singular: 'Hesap', plural: 'Hesaplar' },
                fields: [{ name: 'label', label: 'Ad', type: 'text', required: true }, { name: 'url', label: 'Adres', type: 'text', required: true, validate: (value: unknown) => (typeof value === 'string' && value.startsWith('https://') && checkLink(value) === true) || 'https:// ile başlayan tam adresi yaz.' }],
              },
            ],
          },
          {
            label: 'Duyuru çubuğu',
            fields: [
              {
                name: 'bar', label: 'Duyuru çubuğu', type: 'group',
                fields: [
                  { name: 'visible', label: 'Sitede görünsün', type: 'checkbox', defaultValue: false },
                  { name: 'text', label: 'Metin', type: 'text', localized: true, maxLength: 140 },
                  { ...link, required: false, validate: (value: unknown) => !value || checkLink(value) } as Field,
                ],
              },
            ],
          },
          {
            label: 'Renkler',
            fields: [colour('yellow', 'Sarı'), colour('navy', 'Lacivert'), { name: 'contrast', type: 'ui', admin: { components: { Field: '/portal/cms/colour#Contrast' } } }],
          },
        ],
      },
    ],
  }),
  siteGlobal('settings', { slug: 'menus', label: 'Menüler', admin: { group: 'Site ayarları' }, fields: [menu('header', 'Üst menü'), menu('footer', 'Alt menü')] }),
  siteGlobal('settings', {
    slug: 'site-texts',
    label: 'Sabit metinler',
    admin: { group: 'Site ayarları', description: 'Düğmeler ve kısa metinler. Bir alanı boş bırakırsan ilk metin geri gelir. Dili aşağıdaki düğmelerle seç.' },
    fields: [
      ...TEXT_KEYS.filter((key) => !TEXT_GROUPS.includes(TEXTS[key].where)).map(fixedText),
      ...TEXT_GROUPS.map((group): Field => ({
        type: 'collapsible', label: group, admin: { initCollapsed: true, description: '{tarih}, {tutar} ve {ad} yerine tarih, tutar ve üyenin adı yazılır.' },
        fields: TEXT_KEYS.filter((key) => TEXTS[key].where === group).map(fixedText),
      })),
      reviewed,
    ],
  }),
  siteGlobal('settings', {
    slug: 'content-texts',
    label: 'Haber ve sayfa metinleri',
    admin: { group: 'Site ayarları', description: 'Haberlerdeki ve sayfalardaki düğmeler ve kısa yazılar. Bir alanı boş bırakırsan ilk metin geri gelir. Dili aşağıdaki düğmelerle seç.' },
    fields: [...CONTENT_TEXT_KEYS.map((key) => wordsField(key, CONTENT_TEXTS[key])), reviewed],
  }),
  siteGlobal('settings', {
    slug: 'event-texts',
    label: 'Etkinlik metinleri',
    admin: { group: 'Site ayarları', description: 'Etkinliklerdeki ve kayıt sayfasındaki yazılar. Bir alanı boş bırakırsan ilk metin geri gelir. {sayi}, {tutar}, {tarih}, {ad} ve {eposta} yerine sayı, tutar, tarih, ad ve e-posta adresi yazılır. Dili aşağıdaki düğmelerle seç.' },
    fields: [...EVENT_TEXT_KEYS.map((key) => wordsField(key, EVENT_TEXTS[key])), reviewed],
  }),
  siteGlobal('settings', {
    slug: 'member-texts',
    label: 'Üye kartı ve üyelik metinleri',
    admin: { group: 'Site ayarları', description: 'QR kodu, üyelik ve bilgiler sayfalarındaki yazılar. Bir alanı boş bırakırsan ilk metin geri gelir. {tarih}, {saat} ve {tutar} yerine tarih, saat ve tutar yazılır. Dili aşağıdaki düğmelerle seç.' },
    fields: [...MEMBER_TEXT_KEYS.map((key) => wordsField(key, MEMBER_TEXTS[key])), reviewed],
  }),
];
