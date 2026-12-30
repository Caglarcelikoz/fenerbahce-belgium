import { expect, it } from 'vitest';
import { checkLink } from './links';

it.each(['/', '/haberler', '/sayfa/hakkimizda?x=1#y', 'https://example.com/a'])('accepts %s', (link) => expect(checkLink(link)).toBe(true));
it.each(['', null, 'haberler', '//evil.example', '/\\evil.example', 'http://example.com', 'javascript:alert(1)', 'https://', '/tr', '/nl/nieuws', '/a b'])(
  'refuses %s', (link) => expect(checkLink(link)).toBeTypeOf('string'),
);
