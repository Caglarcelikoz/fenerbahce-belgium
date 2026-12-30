// Invented people. Never put a real member here.

/** Only works on a local database: the seed refuses to run anywhere else. */
export const seedBoardUser = { role: 'administrator' as const, name: 'Deneme Yönetici', email: 'yonetici@example.com', password: 'yalniz-bu-bilgisayar' };

export const secondBoardUser = { role: 'board-member' as const, name: 'Deneme Kurul', email: 'kurul@example.com', password: 'yalniz-bu-bilgisayar' };

export const seedEditor = { role: 'content-editor' as const, name: 'Deneme Editör', email: 'editor@example.com', password: 'yalniz-bu-bilgisayar' };

const daysFrom = (now: Date, days: number) => new Date(now.getTime() + days * 86_400_000).toISOString();

export const seedMembers = (now = new Date()) => [
  { firstName: 'Deniz', lastName: 'Örnek', memberNumber: 1, validUntil: daysFrom(now, 200) },
  { firstName: 'Işıl', lastName: 'Deneme', memberNumber: 2, validUntil: daysFrom(now, 20) },
  { firstName: 'Çağrı', lastName: 'Son Gün', memberNumber: 3, validUntil: daysFrom(now, 0) },
  { firstName: 'Gül', lastName: 'Bekleyen' },
  { firstName: 'Ömer', lastName: 'Yeni Aday' },
  { firstName: 'Şirin', lastName: 'Dün Biten', memberNumber: 4, validUntil: daysFrom(now, -1) },
  { firstName: 'Tolga', lastName: 'Eski', memberNumber: 5, validUntil: daysFrom(now, -400) },
  { firstName: 'Ümit', lastName: 'Ayrılan', memberNumber: 6, validUntil: daysFrom(now, 90), deactivatedOn: daysFrom(now, -10) },
];
