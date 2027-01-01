import 'server-only';
import type { Payload } from 'payload';
import type { Member } from '@/payload-types';
import { fileOf } from '@/shared/files/private-files';
import { privateLink } from '@/shared/files/storage';
import { dateText } from '@/shared/members/labels';
import { type MemberStatus, memberStatus } from '@/shared/members/status';

const clock = new Intl.DateTimeFormat('tr-TR', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Brussels' });

export type LiveStatus = { state: MemberStatus; until: string | null; /** When this was true. */ at: string };

export const STATUS_FIELDS = { validUntil: true, deactivatedOn: true, feeType: true } as const;

export const liveStatus = (member: Pick<Member, keyof typeof STATUS_FIELDS>): LiveStatus =>
  ({ state: memberStatus(member), until: member.validUntil && member.feeType !== 'child' ? dateText(member.validUntil) : null, at: clock.format(new Date()) });

/** A link to someone's own photo that works for a minute, so the page needs no address where photos can be asked for. */
export async function photoOf(payload: Payload, member: number) {
  const file = await fileOf(payload, { member }, 'portrait');
  return file ? { name: file.name, link: privateLink(file.name) } : null;
}
