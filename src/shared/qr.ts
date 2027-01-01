import { encode } from 'uqr';

/** A QR code as one path, with the four empty squares around it that a camera needs. */
export function qrOf(text: string, maxVersion?: number) {
  const { data, size } = encode(text, { ecc: 'M', border: 4, ...(maxVersion && { maxVersion }) });
  return { size, path: data.flatMap((row, y) => row.map((dark, x) => (dark ? `M${x} ${y}h1v1h-1z` : ''))).join('') };
}
