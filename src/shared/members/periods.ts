import { dayInBelgium } from './status';

// The rules for a Membership Period (docs: bylaws 4.2 and 5.2). Days are written as 2026-03-15.

export type Period = { startsOn: string; endsOn: string };

const DAY = 86_400_000;
const plusDays = (day: string, days: number) => new Date(Date.parse(day) + days * DAY).toISOString().slice(0, 10);

/** Twelve months, the last day included: 15 March up to and including 14 March. From 29 February it runs to 28 February. */
export function endOfPeriod(startsOn: string) {
  const [year, month, day] = startsOn.split('-').map(Number);
  return new Date(Date.UTC(year + 1, month - 1, day) - DAY).toISOString().slice(0, 10);
}

/** The first one starts on the day of payment. Renewed in time it follows on, so paying early costs nothing; renewed late it starts on the day of payment. */
export function nextPeriod(paidOn: string, validUntil?: string | null): Period {
  const startsOn = validUntil && paidOn <= validUntil ? plusDays(validUntil, 1) : paidOn;
  return { startsOn, endsOn: endOfPeriod(startsOn) };
}

/** Members who paid for 2026 under the old rule: the whole of 2026, or twelve months from the payment when that is later. */
export function validUntilFor2026(paidOn?: string | null) {
  const end = paidOn ? endOfPeriod(paidOn) : '';
  return end > '2026-12-31' ? end : '2026-12-31';
}

/** How a day is stored: noon, which is the same day in Belgium in summer and in winter. */
export const storedDay = (day: string) => `${day}T12:00:00.000Z`;
export const today = () => dayInBelgium(new Date());
