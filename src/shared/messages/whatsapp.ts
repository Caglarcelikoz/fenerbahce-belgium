/** Opens WhatsApp with the text ready. A Belgian number may be written the usual way: 0470 12 34 56. */
export function whatsappLink(phone: string | null | undefined, text: string) {
  const digits = (phone ?? '').replace(/\(0\)/g, '').replace(/\D/g, '');
  const number = digits.startsWith('00') ? digits.slice(2) : digits.startsWith('0') ? `32${digits.slice(1)}` : digits;
  return `https://wa.me/${number}?text=${encodeURIComponent(text)}`;
}
