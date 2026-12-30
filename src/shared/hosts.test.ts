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
  it.each(['/cms', '/cms/login', '/api', '/api/members', '/CMS', '/%63ms/login', '//cms', '/%2Fcms', '/%E0%A4%A'])(
    'keeps %s off the site', (path) => expect(answerFor('site', path)).toBe('not-found'),
  );

  it.each(['/', '/haberler', '/cmsx', '/apinin-hikayesi', '/logo.svg'])('serves %s on the site', (path) => expect(answerFor('site', path)).toBe('serve'));

  it.each(['/cms', '/cms/login', '/api/members', '/_next/image'])('serves %s on the portal', (path) => expect(answerFor('portal', path)).toBe('serve'));

  it.each(['/haberler', '/logo.svg', '/robots.txt', '/cmsx'])('keeps %s off the portal', (path) => expect(answerFor('portal', path)).toBe('not-found'));

  it('sends the portal address itself to its start', () => expect(answerFor('portal', '/')).toBe('portal-start'));

  it.each(['/', '/cms', '/haberler'])('serves nothing on an unknown address: %s', (path) => expect(answerFor(null, path)).toBe('not-found'));
});
