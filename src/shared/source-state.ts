// Sources outside our own system can stop at any moment. What they gave stays, and the board is told after two days.

export const WARN_HOURS = 48;
type Source = { active?: boolean | null; checkedAt?: string | null; succeededAt?: string | null; createdAt?: string | null };

/** The last try failed, and there was no good one for two days. */
export function isSilent({ active, checkedAt, succeededAt, createdAt }: Source, now: Date) {
  const since = succeededAt ?? createdAt;
  if (!active || !checkedAt || !since || (succeededAt && succeededAt >= checkedAt)) return false;
  return now.getTime() - Date.parse(since) > WARN_HOURS * 3_600_000;
}
