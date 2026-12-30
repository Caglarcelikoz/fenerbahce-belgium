import type { MemberStatus } from './status';

// What the board reads. Turkish only, like the rest of the portal.

export const STATUS_LABELS: Record<MemberStatus, string> = { 'awaiting-payment': 'Ödeme bekliyor', active: 'Aktif', lapsed: 'Süresi doldu', deactivated: 'Üyelikten çıkarıldı' };

/** Whether a Member can sign in. Says nothing about paying. */
export const ACCOUNT_LABELS = { none: 'Hesap yok', 'code-issued': 'Kod verildi', waiting: 'Kontrol bekliyor', active: 'Hesap açık' } as const;
export type AccountStatus = keyof typeof ACCOUNT_LABELS;

export const FEE_TYPES = { standard: 'Standart', women: 'Kadın', youth: 'Genç (18-25)', board: 'Yönetim', business: 'Kurumsal', child: 'Çocuk (muaf)' } as const;
export type FeeType = keyof typeof FEE_TYPES;

export const GENDERS = { female: 'Kadın', male: 'Erkek', other: 'Diğer' } as const;

export const memberNumberText = (number: number) => `BFBD${number}`;

export const optionsOf = (labels: Record<string, string>) => Object.entries(labels).map(([value, label]) => ({ value, label }));

const date = new Intl.DateTimeFormat('tr-TR', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Europe/Brussels' });
export const dateText = (day: Date | string) => date.format(new Date(day));
