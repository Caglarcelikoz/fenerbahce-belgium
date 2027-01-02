import type { Member } from '@/payload-types';
import { dayInBelgium } from '@/shared/members/status';

// Invented people. Never put a real member here.

/** Only works on a local database: the seed refuses to run anywhere else. */
export const seedBoardUser = { role: 'administrator' as const, name: 'Deneme Yönetici', email: 'yonetici@example.com', password: 'yalniz-bu-bilgisayar' };

export const secondBoardUser = { role: 'board-member' as const, name: 'Deneme Kurul', email: 'kurul@example.com', password: 'yalniz-bu-bilgisayar' };

export const seedEditor = { role: 'content-editor' as const, name: 'Deneme Editör', email: 'editor@example.com', password: 'yalniz-bu-bilgisayar' };

/** The day on which someone paid whose period ends this many days from now. */
const paidFor = (now: Date, days: number) => {
  const after = new Date(now.getTime() + (days + 1) * 86_400_000);
  return dayInBelgium(new Date(Date.UTC(after.getUTCFullYear() - 1, after.getUTCMonth(), after.getUTCDate(), 12)));
};
const moment = (now: Date, days: number) => new Date(now.getTime() + days * 86_400_000).toISOString();

type SeedMember = { paid: string[]; parts?: number[] } & Pick<Member, 'firstName' | 'lastName' | 'feeType'> & Partial<Omit<Member, 'id' | 'createdAt' | 'updatedAt'>>;

/** `paid`: the days on which this person paid, the whole fee unless `parts` says something else. Numbers follow from the first payment, in this order. */
export const seedMembers = (now = new Date()): SeedMember[] => [
  { firstName: 'Deniz', lastName: 'Örnek', paid: [paidFor(now, -165), paidFor(now, -166)], feeType: 'board', phone: '+32 470 00 00 01', email: 'deniz@example.com', country: 'BE', province: 'BE23', language: 'nl', birthDate: '1985-05-19T12:00:00.000Z', gender: 'male', congressMember: true, congressNumber: '0000', cardPrinted: true, accountStatus: 'active', accountActivatedAt: moment(now, -60), lastSignInAt: moment(now, -1) },
  { firstName: 'Işıl', lastName: 'Deneme', paid: [paidFor(now, 20)], parts: [75], feeType: 'women', phone: '0470 00 00 00', country: 'BE', province: 'BE22', gender: 'female', cardPrinted: true, accountStatus: 'code-issued' },
  { firstName: 'Çağrı', lastName: 'Son Gün', paid: [paidFor(now, 0)], feeType: 'standard', country: 'NL', city: 'Rotterdam', accountStatus: 'waiting' },
  { firstName: 'Gül', lastName: 'Bekleyen', paid: [dayInBelgium(moment(now, -5))], parts: [20], feeType: 'youth', email: 'gul@example.com', country: 'BE', province: 'BE10' },
  { firstName: 'Ömer', lastName: 'Yeni Aday', paid: [], feeType: 'standard' },
  { firstName: 'Şirin', lastName: 'Dün Biten', paid: [paidFor(now, -1)], feeType: 'women', country: 'DE', city: 'Aachen', cardPrinted: true },
  { firstName: 'Tolga', lastName: 'Eski', paid: [paidFor(now, -400)], feeType: 'standard' },
  { firstName: 'Ümit', lastName: 'Ayrılan', paid: [paidFor(now, 90)], feeType: 'standard', country: 'BE', province: 'BE21', deactivatedOn: moment(now, -10), deactivationReason: 'Kendi isteğiyle ayrıldı (deneme).' },
  { firstName: 'Ege', lastName: 'Örnek', paid: [], feeType: 'child', birthDate: '2016-04-12T12:00:00.000Z', country: 'BE', province: 'BE23' },
];
