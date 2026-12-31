import { readFileSync } from 'node:fs';
import http from 'node:http';
import { expect, test } from '@playwright/test';
import { mailCount, signIn } from './portal';

const port = 3101;
const hosts = { site: `localhost:${port}`, portal: `portal.localhost:${port}` };

// node:http, because it sends the address and the Host header exactly as written here.
function ask(host: string, path: string, { method = 'GET', headers = {} as Record<string, string>, body = '' } = {}) {
  return new Promise<{ status: number; headers: http.IncomingHttpHeaders; text: string }>((resolve, reject) => {
    http.request({ host: '127.0.0.1', port, path, method, headers: { host, ...headers } }, (response) => {
      let text = '';
      response.on('data', (part) => (text += part)).on('end', () => resolve({ status: response.statusCode!, headers: response.headers, text }));
    }).on('error', reject).end(body);
  });
}

// Every route of the build, so a new page is covered without adding it here.
function routes(group: '(site)' | '(portal)') {
  const all: Record<string, string> = JSON.parse(readFileSync('.next/app-path-routes-manifest.json', 'utf8'));
  return Object.entries(all).filter(([file]) => file.startsWith(`/${group}/`))
    .map(([, route]) => route.replace(/\[\[?\.{3}\w+\]\]?|\[\w+\]/g, 'login'));
}

test('the site refuses every portal and API route', async () => {
  const paths = routes('(portal)');
  expect(paths).toEqual(expect.arrayContaining(['/cms/login', '/api/login']));
  for (const path of [...paths, '/cms', '/api', '/api/members', '/api/board-users/login', '/api/board-users/first-register', '/api/graphql', '/parola', '/sistem/kullanicilar', '/sistem/kayitlar', '/hesabim']) {
    for (const method of ['GET', 'POST', 'PATCH', 'DELETE']) {
      const { status, headers } = await ask(hosts.site, path, { method });
      // Outside /cms, /api and /portal the site first adds its language, and then has no such page.
      const closed = /^\/(cms|api|portal)(\/|$)/.test(path);
      if (closed) expect(status, `${method} ${path}`).toBe(404);
      else expect([status, (await ask(hosts.site, headers.location!, { method })).status], `${method} ${path}`).toEqual([307, 404]);
    }
  }
  // Both addresses have a page to sign in. That of the site is for members, who have no password.
  for (const path of ['/tr/giris', '/tr/giris/kod']) {
    const { status, text } = await ask(hosts.site, path);
    expect(status).toBe(200);
    expect(text).not.toMatch(/type="password"|name="remember"/);
  }
});

test('the site refuses other spellings of portal routes', async () => {
  for (const path of ['/%63ms/login', '//cms/login', '/x/../cms/login', '/./cms', '/cms/', '/cms/login.rsc', '/cms.rsc', '/%2Fcms', '/CMS/login', '/%61pi/members', '/_next/../api/members', '/_next/static/../../api/members', '/_next/data/x/cms/login.json', '/_next/image?url=%2Fapi%2Fmembers&w=640&q=75']) {
    const { status, headers, text } = await ask(hosts.site, path);
    if (status === 308) expect((await ask(hosts.site, new URL(headers.location!, `http://${hosts.site}`).pathname)).status, path).toBe(404);
    else expect([400, 404], path).toContain(status);
    expect(text, path).not.toContain('payload');
  }
});

test('the site refuses the server functions of the portal, even with a portal session', async ({ page }) => {
  const cookie = `payload-token=${await signIn(page)}`;

  const manifest: { node: Record<string, { filename: string }> } = JSON.parse(readFileSync('.next/server/server-reference-manifest.json', 'utf8'));
  const [id] = Object.entries(manifest.node).find(([, { filename }]) => filename === 'src/app/(portal)/(cms)/layout.tsx')!;
  const call = (host: string, path: string) => ask(host, path, {
    method: 'POST',
    headers: { cookie, origin: `http://${host}`, 'next-action': id, 'content-type': 'text/plain;charset=UTF-8' },
    body: JSON.stringify([{ name: 'table-state', args: { collectionSlug: 'members', enableRowSelections: false, query: { limit: 10 } } }]),
  });

  expect((await call(hosts.portal, '/cms')).text).toContain('memberNumber'); // the call itself is right
  for (const path of ['/', '/tr', '/tr/boyle-bir-sayfa-yok']) expect((await call(hosts.site, path)).text, path).not.toContain('memberNumber');
  expect((await call(hosts.site, '/cms')).status).toBe(404);

  // Our own functions too: none of them does anything on the site.
  const own = Object.entries(manifest.node).filter(([, { filename }]) => filename.startsWith('src/portal/'));
  expect(own.length).toBeGreaterThan(10);
  const before = mailCount();
  for (const [action] of own) {
    const { headers, text } = await ask(hosts.site, '/tr', {
      method: 'POST',
      headers: { cookie, origin: `http://${hosts.site}`, 'next-action': action, 'content-type': 'text/plain;charset=UTF-8' },
      body: JSON.stringify([{}, {}]),
    });
    expect(headers['set-cookie']).toBeUndefined();
    expect(text).not.toMatch(/"(error|done|codes)":/);
  }
  expect(mailCount()).toBe(before);
});

test('the portal refuses every page of the site', async () => {
  const paths = routes('(site)').filter((path) => path !== '/'); // the portal has its own start there
  expect(paths).toContain('/login');
  for (const path of [...paths, '/tr', '/nl/haberler', '/haberler', '/logo.svg', '/robots.txt']) expect((await ask(hosts.portal, path)).status, path).toBe(404);
  const start = await ask(hosts.portal, '/');
  expect(start.status).toBe(307);
  expect(start.headers.location).toBe('/giris');
});

test('an unknown address shows nothing', async () => {
  for (const path of ['/', '/cms', '/api/members']) expect((await ask('evil.example', path)).status, path).toBe(404);
});

test('the portal gives no data without signing in and stays out of search engines', async () => {
  for (const path of ['/api/members', '/api/board-users', '/api/sign-in-codes', '/api/log-entries', '/api/globals/home', '/api/globals/menus', '/api/globals/site-settings', '/api/globals/site-texts']) expect((await ask(hosts.portal, path)).status, path).toBe(403);
  expect((await ask(hosts.portal, '/giris')).headers['x-robots-tag']).toContain('noindex');
});
