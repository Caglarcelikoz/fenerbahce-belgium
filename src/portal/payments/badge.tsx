import { Badge } from '@/portal/badge';
import { PAYMENT_STATES, type PaymentState } from '@/shared/payments/labels';

const TONE = { booked: 'good', open: 'wait', reversed: 'plain' } as const;
export const PaymentBadge = ({ state }: { state: PaymentState }) => <Badge tone={TONE[state]}>{PAYMENT_STATES[state]}</Badge>;
