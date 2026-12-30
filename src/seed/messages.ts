import type { Payload } from 'payload';
import { queueMessage, sendWaiting } from '@/shared/messages/send';

/** One message in every state, to invented people. */
export async function seedMessages(payload: Payload) {
  const welcome = { message: 'welcome', cause: 'seed', to: { name: 'Deniz Örnek', email: 'deniz@example.com', language: 'nl' }, values: { ad: 'Deniz', no: 'BFBD1', baglanti: 'https://example.com/kart' } } as const;
  await queueMessage(payload, welcome);
  await queueMessage(payload, welcome); // the same cause again: ignored
  await queueMessage(payload, { message: 'renewed', cause: 'seed', to: { name: 'Tolga Eski', email: 'hata@example.com' }, values: { ad: 'Tolga', tarih: '31.12.2027' } });
  await queueMessage(payload, { message: 'reminder', cause: 'seed', to: { name: 'Işıl Deneme', phone: '0470 00 00 00' }, values: { ad: 'Işıl', tarih: '31.01.2027', tutar: '50 €', baglanti: 'https://example.com/odeme' } });
  await sendWaiting(payload);
}
