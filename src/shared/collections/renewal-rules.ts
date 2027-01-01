import type { GlobalConfig } from 'payload';
import { may } from '@/shared/access';
import { SOON_DAYS } from '@/shared/payments/due';
import { loggedGlobal } from './log-entries';

const whole = (value: unknown, from: number, to: number) => (Number.isInteger(value) && Number(value) >= from && Number(value) <= to) || `${from} ile ${to} arasında tam bir sayı yaz.`;

/** No further ahead than the payment page opens: a reminder to pay must lead to a page where one can pay. */
export const RenewalRules: GlobalConfig = loggedGlobal({
  slug: 'renewal-rules',
  label: 'Yenileme hatırlatmaları',
  admin: { group: 'Kurallar', hideAPIURL: true, description: 'Üyelik bitmeden önce iki hatırlatma gider. E-postası olmayanların mesajı Mesajlar sayfasında WhatsApp için hazır bekler. Çocuk üyelere ve üyelikten çıkarılanlara gitmez. Değişiklik, gönderilmiş hatırlatmaları tekrarlamaz.' },
  custom: { area: 'rules' },
  access: { read: may('rules', 'view'), update: may('rules', 'edit') },
  fields: [
    {
      name: 'firstDays', label: 'İlk hatırlatma: bitişten kaç gün önce', type: 'number', required: true, defaultValue: SOON_DAYS, admin: { step: 1, description: `En fazla ${SOON_DAYS} gün; ödeme sayfası da o zaman açılır.` },
      validate: (value: unknown) => whole(value, 2, SOON_DAYS),
    },
    {
      name: 'secondDays', label: 'İkinci hatırlatma: bitişten kaç gün önce', type: 'number', required: true, defaultValue: 30, admin: { step: 1, description: 'Tüzük, üyeliğin bitişinden en az bir ay önce yenilenmesini ister.' },
      validate: (value: unknown, { siblingData }: { siblingData: { firstDays?: number | null } }) => {
        const right = whole(value, 1, SOON_DAYS);
        return right !== true || Number(value) < (siblingData.firstDays ?? SOON_DAYS) ? right : 'İlk hatırlatmadan sonra olmalı, yani daha küçük bir sayı yaz.';
      },
    },
  ],
});
