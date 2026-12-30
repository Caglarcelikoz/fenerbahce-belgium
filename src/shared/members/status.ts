export const memberStatuses = ['awaiting-payment', 'active', 'lapsed', 'deactivated'] as const;
export type MemberStatus = (typeof memberStatuses)[number];

const belgianDay = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Brussels' });

/** The calendar day in Belgium, as 2026-03-15. */
export const dayInBelgium = (moment: Date | string) => belgianDay.format(new Date(moment));

type Facts = {
  /** Last day of the current Membership Period. Empty until the first Payment. */
  validUntil?: string | null;
  /** Set when the board removed the member on purpose. */
  deactivatedOn?: string | null;
  feeType?: string | null;
};

/** Calculated, never stored, so it cannot be out of date. The last day of a period still counts. */
export function memberStatus({ validUntil, deactivatedOn, feeType }: Facts, now = new Date()): MemberStatus {
  if (deactivatedOn) return 'deactivated';
  if (feeType === 'child') return 'active'; // exempt: there is no payment to wait for
  if (!validUntil) return 'awaiting-payment';
  return dayInBelgium(validUntil) >= dayInBelgium(now) ? 'active' : 'lapsed';
}
