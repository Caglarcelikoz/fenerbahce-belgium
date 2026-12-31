import type { GlobalAfterChangeHook, GlobalConfig } from 'payload';
import { may } from '@/shared/access';
import { env } from '@/shared/env';
import { queueMessage } from '@/shared/messages/send';
import { ibanText, isBankName, isIban, plainIban } from '@/shared/payments/iban';
import { loggedGlobal } from './log-entries';

/** Someone who changes the account in secret could collect every fee, so all administrators hear about it at once. */
const tellAdministrators: GlobalAfterChangeHook = async ({ doc, previousDoc, req }) => {
  if (!req.user || (doc.iban === previousDoc?.iban && doc.accountName === previousDoc?.accountName)) return;
  const { docs: administrators } = await req.payload.find({
    collection: 'board-users', where: { and: [{ role: { equals: 'administrator' } }, { blockedAt: { exists: false } }] }, pagination: false, depth: 0, req,
  });
  const by = 'name' in req.user ? String(req.user.name) : '';
  const now = Date.now();
  for (const { id, name, email } of administrators) {
    await queueMessage(req.payload, {
      message: 'accountChanged', cause: `${id}:${now}`, to: { name, email }, req,
      values: { kisi: by, sahip: doc.accountName ?? '', iban: ibanText(doc.iban ?? ''), baglanti: `${env.portalUrl}/cms/globals/payment-details` },
    });
  }
};

export const PaymentDetails: GlobalConfig = loggedGlobal({
  slug: 'payment-details',
  label: 'Banka hesabı',
  admin: { group: 'Kurallar', hideAPIURL: true, description: 'Üyelerin aidatı ödediği hesap. Ödeme sayfasında ve QR kodunda görünür. Yalnızca yöneticiler değiştirebilir; her değişiklikte bütün yöneticilere e-posta gider.' },
  custom: { area: 'rules' },
  access: {
    read: may('rules', 'view'),
    // Whatever the levels say: only the locked role of administrator.
    update: async (args) => args.req.user?.collection === 'board-users' && args.req.user.role === 'administrator' && may('rules', 'edit')(args),
  },
  hooks: { afterChange: [tellAdministrators] },
  fields: [
    {
      name: 'accountName', label: 'Hesap sahibinin tam adı', type: 'text', required: true, maxLength: 70,
      validate: (value: unknown) => (typeof value === 'string' && isBankName(value)) || 'Türkçe harf kullanma (DERNEGI gibi yaz). En fazla 70 karakter.',
      admin: { description: 'Bankadaki adla aynı olsun, Türkçe harf olmadan: örneğin DERNEGI. Bankalar ad ile hesap numarasını karşılaştırır.' },
    },
    {
      name: 'iban', label: 'IBAN', type: 'text', required: true,
      validate: (value: unknown) => (typeof value === 'string' && isIban(value)) || 'Bu IBAN doğru değil. Rakamları kontrol et.',
      hooks: { beforeValidate: [({ value }) => (typeof value === 'string' ? plainIban(value) : value)] },
    },
  ],
});
