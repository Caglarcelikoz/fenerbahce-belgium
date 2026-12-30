import { describe, expect, it } from 'vitest';
import { LANGUAGE_CODES } from '@/shared/languages/languages';
import { asHtml } from './layout';
import { checkWords, examples, fill, firstWords, MESSAGE_KEYS, unknownIn } from './messages';
import { whatsappLink } from './whatsapp';

describe.each(MESSAGE_KEYS)('%s', (message) => {
  it.each(LANGUAGE_CODES)('has good first words in %s', (language) => {
    const { subject, text } = firstWords(message, language);
    expect(subject && text).toBeTruthy();
    expect(checkWords(message, 'subject', subject)).toBe(true);
    expect(checkWords(message, 'text', text)).toBe(true);
    expect(fill(subject + text, examples(message))).not.toMatch(/[{}]/);
  });
});

it('refuses an unknown field and a text without what it is for', () => {
  expect(unknownIn('welcome', '{ad} {isim} {Ad} { no }')).toEqual(['{isim}', '{Ad}', '{ no }']);
  expect(checkWords('welcome', 'text', 'Merhaba {isim}')).toContain('{isim}');
  expect(checkWords('boardCode', 'text', 'Merhaba')).toContain('{kod}');
  expect(checkWords('boardCode', 'subject', 'Merhaba')).toBe(true);
  expect(checkWords('boardCode', 'text', '')).toBe(true);
});

it('fills in once, so a name with braces changes nothing else', () => {
  expect(fill('{ad}: {kod}', { ad: '{kod}', kod: '1' })).toBe('{kod}: 1');
  expect(fill('{constructor} {ad}', {})).toBe('{constructor} {ad}');
});

it('shows text as text, and links as links', () => {
  const html = asHtml('Merhaba <b>"Ali"</b>\nhttps://example.com/a?b=1&c=2\n\nSon', 'tr');
  expect(html).not.toContain('<b>');
  expect(html).toContain('href="https://example.com/a?b=1&#38;c=2"');
  expect(html.match(/<p /g)).toHaveLength(3);
});

it('opens WhatsApp with a Belgian or foreign number', () => {
  for (const phone of ['0470 00 00 00', '+32 470 00 00 00', '0032 470/00.00.00', '+32 (0)470 00 00 00']) expect(whatsappLink(phone, 'a&b')).toBe('https://wa.me/32470000000?text=a%26b');
  expect(whatsappLink('+90 500 000 00 00', '')).toContain('/905000000000?');
  expect(whatsappLink(null, 'x')).toBe('https://wa.me/?text=x');
});
