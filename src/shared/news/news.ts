import type { ContentTextKey } from '@/shared/site-settings/content-texts';

export const CATEGORIES = { association: 'Dernek', event: 'Etkinlik', match: 'Maç', away: 'Deplasman' } as const;
export type Category = keyof typeof CATEGORIES;
export const CATEGORY_TEXTS: Record<Category, ContentTextKey> = { association: 'neAssociation', event: 'neEvent', match: 'neMatch', away: 'neAway' };

const LETTERS: Record<string, string> = { ı: 'i', ß: 'ss', œ: 'oe', æ: 'ae', ø: 'o' };

/** A title as it stands in an address: "Şampiyonluk gecesi!" becomes "sampiyonluk-gecesi". */
export const inAddress = (title: string) =>
  title.toLocaleLowerCase('tr').normalize('NFD').replace(/\p{M}/gu, '').replace(/[ıßœæø]/g, (letter) => LETTERS[letter]).replace(/[^a-z0-9]+/g, '-').slice(0, 70).replace(/^-|-$/g, '');

/** The number decides, the words are for people. So a changed title never breaks a link that was shared. */
export const newsPath = (id: number, title: string) => `/haber/${[id, inAddress(title)].filter(Boolean).join('-')}`;
export const newsIdOf = (address: string) => Number(/^([1-9]\d{0,8})(-|$)/.exec(address)?.[1]) || null;
