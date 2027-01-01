import type { CollectionConfig, Field } from 'payload';
import { levelFor, may, nobody } from '@/shared/access';
import { LANGUAGE_CODES, LANGUAGES_IN_TURKISH, type Language, MAIN } from '@/shared/languages/languages';
import { FEE_TYPES, GENDERS, optionsOf } from '@/shared/members/labels';
import { COUNTRIES, PROVINCES } from '@/shared/members/places';
import { checkLink } from '@/shared/site-settings/links';
import { FORM_TEXT_KEYS, FORM_TEXTS } from '@/shared/applications/texts';
import { reviewed, siteGlobal, translated, wordsField } from './site';

const byOurCode = { create: nobody, update: nobody, delete: nobody };

export const APPLICATION_STATES = { open: 'Karar bekliyor', approved: 'Onaylandı', rejected: 'Reddedildi' } as const;

/** Someone who wants to become a member. Written only by `receive` and `review` in `shared/applications`; the portal shows it on its own pages. */
export const Applications: CollectionConfig = {
  slug: 'applications',
  labels: { singular: 'Başvuru', plural: 'Başvurular' },
  defaultSort: '-createdAt',
  admin: { hidden: true, useAsTitle: 'lastName' },
  custom: { area: 'members' },
  access: { ...byOurCode, read: may('members', 'view') },
  fields: [
    { name: 'firstName', label: 'Ad', type: 'text', required: true },
    { name: 'lastName', label: 'Soyad', type: 'text', required: true },
    { name: 'birthDate', label: 'Doğum tarihi', type: 'date', required: true },
    { name: 'gender', label: 'Cinsiyet', type: 'select', required: true, options: optionsOf(GENDERS) },
    { name: 'phone', label: 'Telefon', type: 'text', required: true },
    { name: 'email', label: 'E-posta', type: 'email', required: true, index: true },
    { name: 'country', label: 'Ülke', type: 'select', required: true, options: COUNTRIES },
    { name: 'province', label: 'Bölge', type: 'select', options: optionsOf(PROVINCES) },
    { name: 'address', label: 'Sokak ve numara', type: 'text', required: true },
    { name: 'postalCode', label: 'Posta kodu', type: 'text' },
    { name: 'city', label: 'Şehir', type: 'text' },
    { name: 'language', label: 'Dil', type: 'select', required: true, options: LANGUAGE_CODES.map((value) => ({ value, label: LANGUAGES_IN_TURKISH[value] })) },
    { name: 'occupation', label: 'Meslek', type: 'text', required: true },
    { name: 'congressNumber', label: 'Kongre üyesi numarası', type: 'text' },
    // The question as it was asked, so a later change in the form does not change what someone answered.
    { name: 'answers', label: 'Ek sorular', type: 'array', fields: [{ name: 'question', label: 'Soru', type: 'text', required: true }, { name: 'answer', label: 'Cevap', type: 'textarea', required: true }] },
    { name: 'bylawsVersion', label: 'Kabul edilen tüzük', type: 'text', required: true },
    { name: 'member', label: 'Üye', type: 'relationship', relationTo: 'members', index: true }, // who this person became, filled in at the approval
    // The decision. Changed only by `shared/applications/review`.
    { name: 'state', label: 'Durum', type: 'select', required: true, defaultValue: 'open', index: true, options: optionsOf(APPLICATION_STATES) },
    { name: 'checks', label: 'Kontroller', type: 'json' }, // per check who did it and when
    { name: 'sameAs', label: 'Kayıtlı üye', type: 'relationship', relationTo: 'members' }, // who in the register this is, according to the board
    { name: 'isNew', label: 'Yeni kişi', type: 'checkbox', defaultValue: false }, // the board looked, and it is none of them
    { name: 'missing', label: 'İstenen bilgiler', type: 'json' },
    { name: 'missingLink', type: 'text', unique: true, access: { read: nobody } }, // a fingerprint
    { name: 'missingUntil', label: 'Bağlantının son günü', type: 'date' },
    { name: 'feeType', label: 'Aidat türü', type: 'select', options: optionsOf(FEE_TYPES) },
    { name: 'approvals', label: 'Onaylar', type: 'array', fields: [{ name: 'by', label: 'Onaylayan', type: 'relationship', relationTo: 'board-users' }, { name: 'at', label: 'Tarih', type: 'date', required: true }] },
    { name: 'decidedBy', label: 'Karar veren', type: 'relationship', relationTo: 'board-users' },
    { name: 'decidedAt', label: 'Karar tarihi', type: 'date' },
    { name: 'rejectionReason', label: 'Ret nedeni', type: 'textarea' }, // for the board only, never sent
    { name: 'key', type: 'text', required: true, unique: true, access: { read: nobody } }, // made by the browser once per form, so sending twice gives one application
    { name: 'source', type: 'text', index: true, access: { read: nobody } }, // a fingerprint, kept for a day to limit spam
  ],
};

export const REFERENCE_STATES = { open: 'Bağlı değil', asked: 'Yanıt bekleniyor', confirmed: 'Tanıyor', denied: 'Tanımıyor', 'asked-other': 'Yeni referans istendi' } as const;

/** Someone the applicant named. Changed only by `shared/references/references`. Two of them count; whoever was replaced stays, with `replacedAt`. */
export const ApplicationReferences: CollectionConfig = {
  slug: 'application-references',
  labels: { singular: 'Referans', plural: 'Referanslar' },
  admin: { hidden: true, useAsTitle: 'name' },
  custom: { area: 'members' },
  access: { ...byOurCode, read: may('members', 'view') },
  fields: [
    { name: 'application', label: 'Başvuru', type: 'relationship', relationTo: 'applications', required: true, index: true },
    { name: 'position', label: 'Sıra', type: 'number', required: true },
    // As the applicant typed it. Never changed, also when a Board User takes the place (R7).
    { name: 'name', label: 'Ad', type: 'text', required: true },
    { name: 'email', label: 'E-posta', type: 'text' },
    { name: 'phone', label: 'Telefon', type: 'text' },
    { name: 'member', label: 'Üye', type: 'relationship', relationTo: 'members', index: true },
    { name: 'state', label: 'Durum', type: 'select', required: true, defaultValue: 'open', options: optionsOf(REFERENCE_STATES) },
    { name: 'linkedBy', label: 'Eşleştiren', type: 'relationship', relationTo: 'board-users' }, // empty when it was certain
    { name: 'confirmedBy', label: 'Elle doğrulayan', type: 'relationship', relationTo: 'board-users' },
    { name: 'takenOverBy', label: 'Yerine geçen', type: 'relationship', relationTo: 'board-users' },
    { name: 'answeredAt', label: 'Yanıt tarihi', type: 'date' },
    { name: 'before', type: 'json', access: { read: nobody } }, // what a Board User took the place of, to undo it
    { name: 'link', type: 'text', unique: true, access: { read: nobody } }, // a fingerprint
    { name: 'linkExpiresAt', label: 'Bağlantının son günü', type: 'date' },
    { name: 'replacedAt', label: 'Değiştirildiği gün', type: 'date' },
  ],
};

/** Something the board has to do. FB-33 gives it a screen; until then the start page lists what is open. */
export const Tasks: CollectionConfig = {
  slug: 'tasks',
  labels: { singular: 'Görev', plural: 'Görevler' },
  defaultSort: 'dueOn',
  admin: { hidden: true, useAsTitle: 'title' },
  custom: { area: 'members' },
  access: { ...byOurCode, read: async ({ req }) => {
    const sees = (await Promise.all((['members', 'tickets'] as const).map(async (area) => ((await levelFor(req, area)) === 'none' ? [] : [area])))).flat();
    return sees.length > 0 && { area: { in: sees } };
  } },
  fields: [
    { name: 'area', label: 'Bölüm', type: 'text', required: true, defaultValue: 'members' }, // who sees it
    { name: 'title', label: 'Görev', type: 'text', required: true },
    { name: 'link', label: 'Sayfa', type: 'text', required: true },
    { name: 'dueOn', label: 'Son gün', type: 'date', required: true },
    { name: 'done', label: 'Tamamlandı', type: 'checkbox', required: true, defaultValue: false, index: true },
  ],
};

/** The board asked for exactly this text (M12). The other languages are drafts. */
export const WARNING: Record<Language, string> = {
  tr: 'Derneğimize üyeliğin yalnızca bilet temini amacıyla yapılmamasını rica ederiz. Üyelik ve bilet başvurusu, maç bileti garantisi anlamına gelmemektedir. Bilet dağıtımı; kontenjan, başvuru koşulları ile dernek ve kulüp değerlendirmesi doğrultusunda yapılmaktadır.',
  nl: 'Word alsjeblieft geen lid alleen om aan tickets te geraken. Lid zijn of een ticket aanvragen is geen garantie op een ticket. Tickets worden verdeeld volgens het aantal beschikbare plaatsen, de voorwaarden van de aanvraag en de beoordeling van de vereniging en de club.',
  fr: 'Merci de ne pas devenir membre uniquement pour obtenir des billets. L’adhésion ou une demande de billet ne garantit pas un billet. Les billets sont répartis selon le nombre de places, les conditions de la demande et l’appréciation de l’association et du club.',
  en: 'Please do not join only to get tickets. Being a member or requesting a ticket does not guarantee a ticket. Tickets are allocated according to the number of places, the conditions of the request and the assessment of the association and the club.',
};

const page = (name: string, label: string, defaultValue: string): Field => ({ name, label, type: 'text', required: true, defaultValue, validate: checkLink, admin: { description: 'Sitedeki bir sayfa: /sayfa/tuzuk. Başka bir site: https://…' } });

export const QUESTION_KINDS = { text: 'Kısa metin', long: 'Uzun metin', 'yes-no': 'Evet / Hayır', choice: 'Listeden seçim' } as const;

export const ApplicationTexts = siteGlobal('settings', {
  slug: 'application-texts',
  label: 'Başvuru formu metinleri',
  admin: { group: 'Site ayarları', description: 'Başvuru formundaki yazılar. Bir alanı boş bırakırsan ilk metin geri gelir. {ad} yerine adayın adı, {no} yerine referansın sırası, {kisi} yerine yazılan kişinin adı gelir. Dili aşağıdaki düğmelerle seç.' },
  fields: [...FORM_TEXT_KEYS.map((key) => wordsField(key, FORM_TEXTS[key])), reviewed],
});

export const ApplicationForm = siteGlobal('rules', {
  slug: 'application-form',
  label: 'Başvuru formu',
  admin: { group: 'Üyelik', description: 'Ad, doğum tarihi, iletişim, adres, meslek, kimlik, fotoğraf, iki referans ve onaylar her zaman sorulur. Buraya kendi sorularını ekleyebilirsin.' },
  fields: [
    {
      name: 'open', label: 'Başvurular açık', type: 'checkbox', defaultValue: false,
      validate: (value: unknown, { siblingData }: { siblingData: { bylawsVersion?: string | null } }) => !value || !!siblingData.bylawsVersion?.trim() || 'Önce tüzüğün tarihini veya sürümünü yaz.',
      admin: { description: 'Kapalıyken sayfa, başvuruların henüz açılmadığını söyler. Önce mevcut üyelerin hesaplarını açmak daha iyidir; yoksa referanslar kendiliğinden bulunamaz. Sunucuda kimlik bilgileri henüz açılmadıysa sayfa yine kapalı kalır.' },
    },
    {
      name: 'warning', label: 'Uyarı', type: 'textarea', localized: true, maxLength: 1000, admin: { rows: 5, description: 'Formun üstünde durur. Boş bırakırsan ilk metin geri gelir.' },
      hooks: { afterRead: [({ value, req }) => value || WARNING[(req.locale ?? MAIN) as Language]] },
    },
    { name: 'bylawsVersion', label: 'Tüzüğün tarihi veya sürümü', type: 'text', maxLength: 60, admin: { description: 'Her başvuruya yazılır, böylece kimin hangi tüzüğü kabul ettiği belli olur. Tüzük değişince burayı da değiştir.' } },
    { name: 'approvals', label: 'Kaç yönetici onaylamalı', type: 'number', required: true, defaultValue: 1, min: 1, max: 5, admin: { step: 1, description: 'Aynı kişi iki kez sayılmaz. Yalnızca yöneticiler onaylayabilir, bu yüzden en az bu kadar yönetici olmalı.' } },
    { type: 'row', fields: [page('bylawsPage', 'Tüzük sayfası', '/sayfa/tuzuk'), page('privacyPage', 'Gizlilik sayfası', '/sayfa/gizlilik')] },
    {
      name: 'questions', label: 'Ek sorular', type: 'array', labels: { singular: 'Soru', plural: 'Sorular' }, maxRows: 15,
      admin: { initCollapsed: true, description: 'Sırayı sürükleyerek değiştir. Kapatılan soru formda görünmez, eski cevaplar başvurularda kalır.', components: { RowLabel: { path: '/portal/cms/menu-row#MenuRow', clientProps: { name: 'Soru' } } } },
      fields: [
        translated({ name: 'label', label: 'Soru', maxLength: 200 }),
        { name: 'kind', label: 'Tür', type: 'select', required: true, defaultValue: 'text', options: optionsOf(QUESTION_KINDS) },
        {
          name: 'choices', label: 'Seçenekler', type: 'array', labels: { singular: 'Seçenek', plural: 'Seçenekler' }, maxRows: 30,
          admin: { condition: (_, row) => row?.kind === 'choice' },
          validate: (value: unknown, { siblingData }: { siblingData: { kind?: string } }) => siblingData.kind !== 'choice' || (Array.isArray(value) && value.length > 1) || 'En az iki seçenek ekle.',
          fields: [translated({ name: 'label', label: 'Seçenek', maxLength: 100 })],
        } as Field,
        { name: 'required', label: 'Zorunlu', type: 'checkbox', defaultValue: false },
        { name: 'visible', label: 'Formda görünsün', type: 'checkbox', defaultValue: true },
      ],
    },
  ],
});
