import { describe, expect, it } from 'vitest';
import { answerFor, hostOf } from './hosts';

const urls = { site: 'https://fenerbahcebelgium.be', portal: 'https://bestuur.fenerbahcebelgium.be' };

describe('hostOf', () => {
  it('recognises both addresses', () => {
    expect(hostOf('fenerbahcebelgium.be', urls)).toBe('site');
    expect(hostOf('Bestuur.Fenerbahcebelgium.be', urls)).toBe('portal');
  });

  it.each([null, '', 'evil.example', 'fenerbahcebelgium.be.evil.example', 'x.bestuur.fenerbahcebelgium.be', 'fenerbahcebelgium.be:81'])(
    'does not know %s', (host) => expect(hostOf(host, urls)).toBeNull(),
  );
});

describe('answerFor', () => {
  it.each(['/portal', '/portal/giris', '/cms', '/cms/login', '/api', '/api/members', '/CMS', '/%63ms/login', '//cms', '/%2Fcms', '/%E0%A4%A'])(
    'keeps %s off the site', (path) => expect(answerFor('site', path)).toBe('not-found'),
  );

  it.each(['/tr', '/nl/haberler', '/tr/cms', '/logo.svg', '/_next/image'])('serves %s on the site', (path) => expect(answerFor('site', path)).toBe('serve'));

  it.each(['/', '/haberler', '/cmsx', '/apinin-hikayesi', '/de', '/TR', '/trx', '/constructor'])('puts a language in front of %s', (path) => expect(answerFor('site', path)).toBe('choose-language'));

  it.each(['/cms', '/cms/collections/members', '/api/members', '/_next/image'])('serves %s on the portal', (path) => expect(answerFor('portal', path)).toBe('serve'));

  it('replaces the account page of Payload by our own', () => expect(answerFor('portal', '/cms/account')).toBe('portal-account'));

  it.each(['/cms/login', '/cms/forgot', '/cms/reset/abc', '/cms/create-first-user'])('replaces %s by our own sign-in', (path) =>
    expect(answerFor('portal', path)).toBe('portal-sign-in'),
  );

  it.each(['/', '/giris', '/haberler', '/logo.svg', '/robots.txt', '/cmsx', '/portal/giris', '/CMS'])('looks up %s in the portal folder', (path) =>
    expect(answerFor('portal', path)).toBe('portal-page'),
  );

  it.each(['/', '/cms', '/haberler'])('serves nothing on an unknown address: %s', (path) => expect(answerFor(null, path)).toBe('not-found'));
});
