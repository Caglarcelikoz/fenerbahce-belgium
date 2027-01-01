import { GATE_COOKIE, GATE_DAYS } from '@/shared/gate';
import { MEMBER_COOKIE, SIGNED_IN_DAYS } from '@/shared/member-access/cookie';
import { CODE_MINUTES } from '@/shared/member-access/store';
import type { ContentTextKey } from '@/shared/site-settings/content-texts';
import { STEP_COOKIE, STEP_DAYS } from '@/site/activation/cookie';
import { CACHE } from '@/site/card/kept';
import { PLACE as DRAFT } from '@/site/join/draft';
import { ASKED_COOKIE } from '@/site/member/asked';
import { DAYS, PLACE as CHOICE } from '@/site/outside/consent';

type Kept = { name: string; why: ContentTextKey; time?: [amount: number, unit: 'minute' | 'day']; /** Instead of a time, or around it. */ until?: ContentTextKey };

/** Everything the site puts in the browser of a visitor. What is missing here makes e2e/contact.spec.ts fail. */
export const KEPT: Kept[] = [
  { name: ASKED_COOKIE, why: 'ckAsked', time: [CODE_MINUTES, 'minute'] },
  { name: MEMBER_COOKIE, why: 'ckMember', time: [SIGNED_IN_DAYS, 'day'], until: 'ckLast' },
  { name: STEP_COOKIE, why: 'ckStep', time: [STEP_DAYS, 'day'] },
  { name: DRAFT, why: 'ckDraft', until: 'ckTab' },
  { name: CACHE, why: 'ckCard', until: 'ckOut' },
  { name: CHOICE, why: 'ckChoice', time: [DAYS, 'day'] },
  ...(process.env.SITE_PASSWORD ? [{ name: GATE_COOKIE, why: 'ckGate', time: [GATE_DAYS, 'day'] } satisfies Kept] : []),
];
