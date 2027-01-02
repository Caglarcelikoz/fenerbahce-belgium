import type { Member } from '@/payload-types';
import { today } from '@/shared/members/periods';
import { dayInBelgium } from '@/shared/members/status';

// Who may be linked as family, and as what. Two adults agree themselves, or the board links them; a child under 18 has no account and belongs to a parent (F3, F5).

export const FAMILY_KINDS = { adult: 'Yetişkin', child: 'Çocuk' } as const;
export const FAMILY_STATES = { asked: 'Soruldu', linked: 'Bağlı', declined: 'Kabul edilmedi', missed: 'Bulunamadı' } as const;

/** The 18th birthday, as 2031-04-02. */
export function adultFrom(birthDate: string) {
  const [year, ...rest] = dayInBelgium(birthDate).split('-');
  return [Number(year) + 18, ...rest].join('-');
}

/** Only with a known birth date: nobody counts as a child by guessing. */
export const isMinor = ({ birthDate }: Pick<Member, 'birthDate'>, day = today()) => !!birthDate && day < adultFrom(birthDate);

type Person = Pick<Member, 'id' | 'birthDate' | 'feeType' | 'deactivatedOn'>;
export const REFUSALS = {
  self: 'Bu üyenin kendisi.',
  removed: 'Üyelikten çıkarılan biri bağlanamaz.',
  'no-birth-date': 'Aidat türü çocuk olan üyenin doğum tarihi eksik. Önce doğum tarihini ekle.',
  children: 'İki çocuk birbirine bağlanamaz. Çocuğu annesine veya babasına bağla.',
} as const;

/** How the board can link two members, or why it cannot. For a child the parent comes first. */
export function pairOf(one: Person, other: Person, day = today()): { kind: keyof typeof FAMILY_KINDS; member: number; relative: number } | { refused: keyof typeof REFUSALS } {
  if (one.id === other.id) return { refused: 'self' };
  if (one.deactivatedOn || other.deactivatedOn) return { refused: 'removed' };
  if ([one, other].some(({ feeType, birthDate }) => feeType === 'child' && !birthDate)) return { refused: 'no-birth-date' };
  const [young, old] = [isMinor(one, day), isMinor(other, day)];
  if (young && old) return { refused: 'children' };
  return young ? { kind: 'child', member: other.id, relative: one.id } : { kind: old ? 'child' : 'adult', member: one.id, relative: other.id };
}

/** "BFBD12", "bfbd 12" or "12". */
export const numberIn = (typed: string) => Number(/^(?:bfbd)?0*([1-9]\d{0,6})$/i.exec(typed.replace(/[\s.-]/g, ''))?.[1] ?? 0) || null;
