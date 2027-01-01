import type { Problem } from '@/shared/applications/read';
import type { FormTextKey } from '@/shared/applications/texts';

/** What to say about each mistake. */
export const MISTAKES: Record<Problem, FormTextKey> = {
  required: 'joRequired', email: 'joBadEmail', phone: 'joBadPhone', number: 'joBadNumber', 'postal-code': 'joBadPostalCode', date: 'joBadDate', age: 'joYoung', contact: 'joBadContact', same: 'joSameReference',
  self: 'joOwnReference', 'one-number': 'joNeedNumber', tick: 'joNeedTick', photo: 'joBadPhoto', copy: 'joBadCopy', large: 'joTooLarge',
};
