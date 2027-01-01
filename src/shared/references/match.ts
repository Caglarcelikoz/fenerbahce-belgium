import type { Member } from '@/payload-types';
import { sameName, similarName } from '@/shared/members/names';
import { internationalPhone } from '@/shared/members/phone';
import { dayInBelgium, memberStatus } from '@/shared/members/status';

// Which member an applicant means (R2). Only the board ever sees the outcome (R4).

export const PERSON_FIELDS = { firstName: true, lastName: true, memberNumber: true, email: true, phone: true, country: true, province: true, city: true, birthDate: true, language: true, validUntil: true, deactivatedOn: true, feeType: true } as const;
export type Person = Pick<Member, 'id' | keyof typeof PERSON_FIELDS>;
export type Typed = { name: string; email?: string | null; phone?: string | null };
type Applicant = { firstName: string; lastName: string; email: string; phone: string; birthDate: string };

export const fullName = ({ firstName, lastName }: { firstName: string; lastName: string }) => `${firstName} ${lastName}`;
const phoneOf = ({ phone, country }: Pick<Person, 'phone' | 'country'>) => (phone ? internationalPhone(phone, country ?? undefined) : null);

export const hasContact = (member: Person, { email, phone }: Omit<Typed, 'name'>) => (!!email && member.email?.toLowerCase() === email.toLowerCase()) || (!!phone && phoneOf(member) === phone);

/** Someone who was a member before and applies again. */
export const isApplicant = (member: Person, applicant: Applicant) =>
  sameName(fullName(member), fullName(applicant)) && (hasContact(member, applicant) || (!!member.birthDate && dayInBelgium(member.birthDate) === dayInBelgium(applicant.birthDate)));

/** An exempt child is a member, but cannot vouch for anyone. */
export const mayVouch = (member: Person) => member.feeType !== 'child' && memberStatus(member) === 'active';

export const REASONS = { choose: 'Senin seçmen gerekiyor', nobody: 'Üye bulunamadı', 'not-active': 'Üyeliği aktif değil', same: 'Diğer referansla aynı üye', self: 'Aday kendini yazmış' } as const;

type Others = { applicant: Applicant; /** The member of the other reference. */ taken?: number | null; /** Who was linked before, so is never asked again without the board. */ earlier?: number[] };

/** `sure`: exactly one active member has this email or phone and this name. Otherwise the board picks from `candidates`. */
export function match(typed: Typed, members: Person[], { applicant, taken, earlier = [] }: Others): { sure?: Person; candidates: Person[]; why: keyof typeof REASONS } {
  const found = members.filter((member) => member.feeType !== 'child' && (hasContact(member, typed) || similarName(typed.name, fullName(member))));
  const free = found.filter((member) => member.id !== taken && !isApplicant(member, applicant));
  const candidates = free.filter(mayVouch);
  const exact = candidates.filter((member) => hasContact(member, typed) && sameName(typed.name, fullName(member)));
  if (exact.length === 1 && !earlier.includes(exact[0].id)) return { sure: exact[0], candidates: exact, why: 'choose' };
  const score = (member: Person) => (hasContact(member, typed) ? 2 : 0) + (sameName(typed.name, fullName(member)) ? 1 : 0);
  return {
    candidates: candidates.toSorted((a, b) => score(b) - score(a)).slice(0, 5),
    why: candidates.length ? 'choose' : free.length ? 'not-active' : found.some(({ id }) => id === taken) ? 'same' : found.length ? 'self' : 'nobody',
  };
}
