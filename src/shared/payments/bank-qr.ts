import { qrOf } from '@/shared/qr';
import { plainIban } from './iban';

export type Transfer = { name: string; iban: string; amount: number; reference: string };

/**
 * What a banking app reads: EPC069-12 version 002, where the BIC may stay empty.
 * Belgium puts its structured communication in the field for a structured reference (Febelfin, QR code on invoice).
 * Nothing may follow the last field.
 */
export const transferText = ({ name, iban, amount, reference }: Transfer) =>
  ['BCD', '002', '1', 'SCT', '', name.replace(/\s+/g, ' ').trim().slice(0, 70), plainIban(iban), `EUR${amount.toFixed(2)}`, '', reference].join('\n');

export const transferQr = (transfer: Transfer) => qrOf(transferText(transfer), 13); // the largest the banks accept
