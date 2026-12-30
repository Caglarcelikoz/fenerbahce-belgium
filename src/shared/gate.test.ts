import { describe, expect, it } from 'vitest';
import { gateFor, gatePage, ownAddress, same } from './gate';

const PAYLOAD_SECRET = 'secret';
const SITE_PASSWORD = 'a-long-shared-password';

describe('gateFor', () => {
  it('has no gate on a computer', () => expect(gateFor({ PAYLOAD_SECRET }).state).toBe('open'));
  it('asks for the password online', () => expect(gateFor({ VERCEL: '1', PAYLOAD_SECRET, SITE_PASSWORD }).state).toBe('closed'));
  it.each([{}, { SITE_PASSWORD: '' }, { SITE_PASSWORD: 'short' }, { SITE_PASSWORD, PAYLOAD_SECRET: '' }, { SITE_OPEN: 'no' }, { SITE_OPEN: 'true' }])(
    'shows nothing online with %o', (settings) => expect(gateFor({ VERCEL: '1', PAYLOAD_SECRET, ...settings }).state).toBe('locked'),
  );
  it('opens only when told so', () => expect(gateFor({ VERCEL: '1', SITE_OPEN: 'yes' }).state).toBe('open'));
  it('gives another pass for another password', () => {
    const pass = (password: string) => { const gate = gateFor({ PAYLOAD_SECRET, SITE_PASSWORD: password }); return gate.state === 'closed' && gate.pass; };
    expect(pass(SITE_PASSWORD)).toMatch(/^[0-9a-f]{64}$/);
    expect(pass(SITE_PASSWORD)).not.toBe(pass(`${SITE_PASSWORD}!`));
  });
});

it('compares', () => {
  expect(same('a', 'a')).toBe(true);
  for (const wrong of [undefined, '', 'A', 'aa']) expect(same(wrong, 'a')).toBe(false);
});

describe('ownAddress', () => {
  const base = 'https://site.example';
  it('keeps an own page', () => expect(ownAddress('/nl/haberler?a=1', base).href).toBe('https://site.example/nl/haberler?a=1'));
  it.each([null, '', 'https://evil.example', '//evil.example', '/\\evil.example', '/\t/evil.example', 'javascript:alert(1)', '/onizleme', '//'])(
    'goes to the start instead of %j', (wanted) => expect(ownAddress(wanted, base).href).toBe('https://site.example/'),
  );
});

it('writes the address into the page as text', () => expect(gatePage({ next: '/"><script>', wrong: false })).not.toContain('<script>'));
