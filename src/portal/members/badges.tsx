import { Badge } from '@/portal/badge';
import { ACCOUNT_LABELS, type AccountStatus, STATUS_LABELS } from '@/shared/members/labels';
import type { MemberStatus } from '@/shared/members/status';

const STATUS_TONE = { active: 'good', 'awaiting-payment': 'wait', lapsed: 'stop', deactivated: 'plain' } as const;
const ACCOUNT_TONE = { active: 'good', waiting: 'wait', 'code-issued': 'plain', none: 'plain' } as const;

export const StatusBadge = ({ state }: { state: MemberStatus }) => <Badge tone={STATUS_TONE[state]}>{STATUS_LABELS[state]}</Badge>;
export const AccountBadge = ({ state }: { state: AccountStatus }) => <Badge tone={ACCOUNT_TONE[state]}>{ACCOUNT_LABELS[state]}</Badge>;
