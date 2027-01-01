export const WAITING_STATES = { waiting: 'Onay bekliyor', confirmed: 'Onaylandı', skipped: 'Üye yapılmadı' } as const;
export type WaitingState = keyof typeof WAITING_STATES;

/** The year of the workbook. Whoever paid for it without a date is a member until its last day (docs: membership period rules). */
export const WORKBOOK_YEAR = 2026;
