export const METHODS = { bank: 'Banka havalesi', cash: 'Nakit' } as const;
export type Method = keyof typeof METHODS;
/** Unknown only for a payment from the old workbook. */
export const SAVED_METHODS = { ...METHODS, unknown: 'Yöntem bilinmiyor' } as const;

/** Follows from the payment itself, see `paymentState`. */
export const PAYMENT_STATES = { booked: 'Tamam', open: 'Eksik ödeme', reversed: 'Geri alındı' } as const;
export type PaymentState = keyof typeof PAYMENT_STATES;

export const paymentState = ({ reversedOn, period }: { reversedOn?: string | null; period?: unknown }): PaymentState => (reversedOn ? 'reversed' : period ? 'booked' : 'open');

const [whole, exact] = [0, 2].map((digits) => new Intl.NumberFormat('tr-TR', { minimumFractionDigits: digits, maximumFractionDigits: digits }));
/** 80 € or 80,50 € */
export const euro = (amount: number) => `${(Number.isInteger(amount) ? whole : exact).format(amount)} €`;
