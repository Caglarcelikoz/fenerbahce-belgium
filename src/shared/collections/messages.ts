import type { CollectionConfig, Field, GlobalConfig } from 'payload';
import { may, nobody } from '@/shared/access';
import { type Language, MAIN } from '@/shared/languages/languages';
import { checkWords, definition, firstWords, type Message, MESSAGE_KEYS } from '@/shared/messages/messages';
import { loggedGlobal } from './log-entries';

const part = (message: Message, name: 'subject' | 'text'): Field => ({
  name: `${message}${name === 'subject' ? 'Subject' : 'Text'}`,
  label: `${definition(message).name}: ${name === 'subject' ? 'konu' : 'metin'}`,
  type: name === 'subject' ? 'text' : 'textarea',
  localized: !('board' in definition(message)),
  maxLength: name === 'subject' ? 150 : 3000,
  ...(name === 'text' && { admin: { rows: 7 } }),
  validate: (value: unknown) => checkWords(message, name, value),
  hooks: { afterRead: [({ value, req }) => value || firstWords(message, (req.locale ?? MAIN) as Language)?.[name]] },
}) as Field;

export const Messages: GlobalConfig = loggedGlobal({
  slug: 'messages',
  label: 'Mesaj metinleri',
  admin: { group: 'Mesajlar', hideAPIURL: true, description: 'Otomatik mesajların metinleri. Bir alanı boş bırakırsan ilk metin geri gelir. Dili aşağıdaki düğmelerle seç.' },
  custom: { area: 'rules' },
  access: { read: may('rules', 'view'), update: may('rules', 'edit') },
  fields: [
    ...MESSAGE_KEYS.map((message): Field => ({
      type: 'collapsible',
      label: definition(message).name,
      admin: { initCollapsed: true, description: `${definition(message).when}.${'board' in definition(message) ? ' Yalnızca Türkçe.' : ''}` },
      fields: [
        part(message, 'subject'),
        part(message, 'text'),
        { name: `${message}Preview`, type: 'ui', admin: { components: { Field: { path: '/portal/cms/message-preview#MessagePreview', clientProps: { message } } } } },
      ],
    })),
    {
      name: 'reviewed', label: 'Bu dildeki metinleri kontrol ettim', type: 'checkbox', localized: true,
      admin: { position: 'sidebar', description: 'Felemenkçe, Fransızca ve İngilizce metinler taslaktır. Bir kişi okuyup düzelttikten sonra işaretle.' },
    },
  ],
});

export const MESSAGE_STATES = { waiting: 'Bekliyor', 'by-hand': 'WhatsApp ile gönderilecek', sent: 'Gönderildi', failed: 'Gönderilemedi' } as const;
export type MessageState = keyof typeof MESSAGE_STATES;

/** What went to whom. Filled by `queueMessage` only; the board sees it on the page Mesajlar. */
export const SentMessages: CollectionConfig = {
  slug: 'sent-messages',
  labels: { singular: 'Mesaj', plural: 'Mesajlar' },
  defaultSort: '-createdAt',
  admin: { hidden: true, useAsTitle: 'name' }, // has its own page
  custom: { area: 'members' },
  access: { create: nobody, read: may('members', 'view'), update: nobody, delete: nobody },
  fields: [
    { name: 'cause', label: 'Neden', type: 'text', required: true, unique: true, access: { read: nobody } },
    { name: 'message', label: 'Mesaj', type: 'text', required: true },
    { name: 'language', label: 'Dil', type: 'text', required: true },
    { name: 'name', label: 'Ad', type: 'text', required: true },
    { name: 'email', label: 'E-posta', type: 'text' },
    { name: 'phone', label: 'Telefon', type: 'text' },
    { name: 'member', label: 'Üye', type: 'relationship', relationTo: 'members' },
    { name: 'status', label: 'Durum', type: 'select', required: true, index: true, options: Object.entries(MESSAGE_STATES).map(([value, label]) => ({ value, label })) },
    { name: 'subject', label: 'Konu', type: 'text', required: true },
    // Can hold a personal link: kept only until it is sent, and shown only to who has to send it by hand.
    { name: 'text', label: 'Metin', type: 'textarea', access: { read: nobody } },
    { name: 'attempts', label: 'Deneme sayısı', type: 'number', required: true, defaultValue: 0 },
    { name: 'nextAttemptAt', label: 'Sonraki deneme', type: 'date' },
    { name: 'sentAt', label: 'Gönderildiği zaman', type: 'date' },
    { name: 'error', label: 'Hata', type: 'text' },
  ],
};
