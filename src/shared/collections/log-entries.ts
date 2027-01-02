import type { CollectionAfterChangeHook, CollectionAfterDeleteHook, CollectionConfig, FlattenedField, GlobalAfterChangeHook, GlobalConfig, PayloadRequest } from 'payload';
import { may, nobody } from '@/shared/access';

declare module 'payload' {
  interface RequestContext {
    /** Says what a change means, when "changed" is not enough. False when whoever makes the change writes one entry for all of it. */
    logAs?: LogAction | false;
  }
}

export const LOG_ACTIONS = {
  created: 'Ekledi',
  changed: 'Değiştirdi',
  deleted: 'Sildi',
  'member-deactivated': 'Üyelikten çıkardı',
  'member-reactivated': 'Üyeliğe geri aldı',
  'payment-confirmed': 'Ödemeyi onayladı',
  'payment-reversed': 'Ödemeyi geri aldı',
  exported: 'Listeyi indirdi',
  invited: 'Davet etti',
  'user-changed': 'Kullanıcıyı değiştirdi',
  blocked: 'Engelledi',
  unblocked: 'Engeli kaldırdı',
  'password-reset': 'Parolasını sıfırladı',
  'password-set': 'Parola belirledi',
  'email-changed': 'E-postasını değiştirdi',
  // No longer happens; old entries still hold these two.
  'recovery-codes-made': 'Kurtarma kodları oluşturdu',
  'recovery-code-used': 'Kurtarma koduyla girdi',
  'levels-changed': 'Yetkileri değiştirdi',
  'photo-saved': 'Fotoğrafını kaydetti',
  'photo-deleted': 'Fotoğrafını sildi',
  'identity-saved': 'Kimlik bilgisini kaydetti',
  'identity-opened': 'Kimlik bilgisini açtı',
  'identity-checked': 'Kimliğini kontrol etti, fotokopi silindi',
  'reference-linked': 'Referansı bir üyeye bağladı',
  'reference-asked-again': 'Referansa yeniden sordu',
  'reference-confirmed': 'Referansı elle doğruladı',
  'reference-other': 'Adaydan başka referans istedi',
  'reference-taken': 'Kendisi referans oldu',
  'reference-returned': 'Referans onayını geri aldı',
  'application-checked': 'Başvuruda kontrol etti',
  'application-unchecked': 'Başvuruda kontrolü geri aldı',
  'application-matched': 'Başvurunun kime ait olduğunu seçti',
  'application-asked': 'Adaydan eksik bilgi istedi',
  'application-completed': 'Aday eksik bilgiyi tamamladı',
  'application-approved': 'Başvuruyu onayladı',
  'application-rejected': 'Başvuruyu reddetti',
  'card-renewed': 'Yeni QR kodu verdi',
  'changed-own': 'Üye kendi bilgilerini değiştirdi',
  'members-imported': 'Excel\'den üye listesini aldı',
  'account-link-made': 'Hesap bağlantısı hazırladı',
  'account-link-withdrawn': 'Hesap bağlantısını geri aldı',
  'account-opened': 'Hesabını açtı',
  'waiting-confirmed': 'Listedeki kişiyi üye yaptı',
  'waiting-skipped': 'Listedeki kişiyi üye yapmadı',
  'waiting-returned': 'Listedeki kişiyi yeniden sıraya aldı',
  'place-given': 'Yedek listeden yer verdi',
  'registration-cancelled': 'Etkinlik kaydını iptal etti',
  'event-paid': 'Etkinlik ödemesini işaretledi',
  'event-unpaid': 'Etkinlik ödemesini geri aldı',
  'family-linked': 'Aile üyesi olarak bağladı',
  'family-unlinked': 'Aile bağını kaldırdı',
  'family-joined': 'Üye aile bağını kabul etti',
  'family-left': 'Üye aile bağını kaldırdı',
  'changed-by-parent': 'Çocuğun bilgilerini annesi veya babası değiştirdi',
  'identity-deleted': 'Kimlik fotokopisi süresi dolunca silindi',
} as const;
export type LogAction = keyof typeof LOG_ACTIONS;

/**
 * Who did what, and when. Holds the names of changed fields, never their contents,
 * so no personal data or identity number can end up here.
 */
export const LogEntries: CollectionConfig = {
  slug: 'log-entries',
  labels: { singular: 'Kayıt', plural: 'Kayıtlar' },
  defaultSort: '-createdAt',
  admin: { hidden: true }, // has its own page
  custom: { area: 'system' },
  access: { create: nobody, read: may('system', 'view'), update: nobody, delete: nobody },
  fields: [
    { name: 'action', type: 'select', required: true, index: true, options: Object.entries(LOG_ACTIONS).map(([value, label]) => ({ value, label })) },
    { name: 'by', type: 'relationship', relationTo: 'board-users' },
    { name: 'about', type: 'relationship', relationTo: 'board-users' },
    { name: 'collection', type: 'text' },
    { name: 'record', type: 'text' },
    { name: 'details', type: 'text' },
  ],
};

type Entry = { action: LogAction; about?: number; collection?: string; record?: string; details?: string };

/** Written in the same transaction as the change itself: both happen, or neither. */
export async function log(req: PayloadRequest, entry: Entry) {
  await req.payload.create({ collection: 'log-entries', data: { ...entry, by: req.user?.collection === 'board-users' ? req.user.id : undefined }, req });
}

const TECHNICAL = ['id', 'createdAt', 'updatedAt'];

type Doc = Record<string, unknown>;
const changedFields = (fields: FlattenedField[], doc: Doc, previous: Doc | undefined) =>
  fields
    .filter((field) => !('virtual' in field && field.virtual) && !TECHNICAL.includes(field.name))
    .map(({ name }) => name)
    .filter((name) => JSON.stringify(doc[name] ?? null) !== JSON.stringify(previous?.[name] ?? null));

const afterChange: CollectionAfterChangeHook = async ({ collection, doc, previousDoc, operation, req }) => {
  if (!req.user || req.context.logAs === false) return;
  const changed = operation === 'create' ? [] : changedFields(collection.flattenedFields, doc, previousDoc);
  if (operation === 'update' && !changed.length) return;
  await log(req, { action: req.context.logAs || (operation === 'create' ? 'created' : 'changed'), collection: collection.slug, record: String(doc.id), details: (!req.context.logAs && changed.join(',')) || undefined });
};

const afterDelete: CollectionAfterDeleteHook = async ({ collection, id, req }) => {
  if (req.user && req.context.logAs !== false) await log(req, { action: 'deleted', collection: collection.slug, record: String(id) });
};

/** Every change by a Board User in this collection lands in the log. */
export const logged = (collection: CollectionConfig): CollectionConfig => ({
  ...collection,
  hooks: {
    ...collection.hooks,
    afterChange: [...(collection.hooks?.afterChange ?? []), afterChange],
    afterDelete: [...(collection.hooks?.afterDelete ?? []), afterDelete],
  },
});

const afterGlobalChange: GlobalAfterChangeHook = async ({ global, doc, previousDoc, req }) => {
  if (!req.user) return;
  const changed = changedFields(global.flattenedFields, doc, previousDoc);
  if (changed.length) await log(req, { action: 'changed', collection: global.slug, details: changed.join(',') });
};

/** The same for a page with settings, of which there is only one. */
export const loggedGlobal = (global: GlobalConfig): GlobalConfig => ({
  ...global,
  hooks: { ...global.hooks, afterChange: [...(global.hooks?.afterChange ?? []), afterGlobalChange] },
});
