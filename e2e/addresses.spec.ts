import { readFileSync } from 'node:fs';
import http from 'node:http';
import { expect, test } from '@playwright/test';
import { seedBoardUser } from '../src/seed/data';

const port = 3101;
const hosts = { site: `localhost:${port}`, portal: `bestuur.localhost:${port}` };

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
  for (const path of [...paths, '/cms', '/api', '/api/members', '/api/board-users/login', '/api/board-users/first-register', '/api/graphql']) {
    for (const method of ['GET', 'POST', 'PATCH', 'DELETE']) {
      expect((await ask(hosts.site, path, { method })).status, `${method} ${path}`).toBe(404);
    }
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

test('the site refuses the server functions of the portal, even with a portal session', async () => {
  const login = await ask(hosts.portal, '/api/board-users/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: seedBoardUser.email, password: seedBoardUser.password }),
  });
  const cookie = login.headers['set-cookie']![0].split(';')[0];

  const manifest: { node: Record<string, { filename: string }> } = JSON.parse(readFileSync('.next/server/server-reference-manifest.json', 'utf8'));
  const [id] = Object.entries(manifest.node).find(([, { filename }]) => filename === 'src/app/(portal)/layout.tsx')!;
  const call = (host: string, path: string) => ask(host, path, {
    method: 'POST',
    headers: { cookie, origin: `http://${host}`, 'next-action': id, 'content-type': 'text/plain;charset=UTF-8' },
    body: JSON.stringify([{ name: 'table-state', args: { collectionSlug: 'members', enableRowSelections: false, query: { limit: 10 } } }]),
  });

  expect((await call(hosts.portal, '/cms')).text).toContain('memberNumber'); // the call itself is right
  for (const path of ['/', '/boyle-bir-sayfa-yok']) expect((await call(hosts.site, path)).text, path).not.toContain('memberNumber');
  expect((await call(hosts.site, '/cms')).status).toBe(404);
});

test('the portal refuses every page of the site', async () => {
  const paths = routes('(site)').filter((path) => path !== '/'); // the portal has its own start there
  expect(paths).toContain('/login');
  for (const path of [...paths, '/haberler', '/logo.svg', '/robots.txt']) expect((await ask(hosts.portal, path)).status, path).toBe(404);
  const start = await ask(hosts.portal, '/');
  expect(start.status).toBe(307);
  expect(start.headers.location).toBe(`http://${hosts.portal}/cms`);
});

test('an unknown address shows nothing', async () => {
  for (const path of ['/', '/cms', '/api/members']) expect((await ask('evil.example', path)).status, path).toBe(404);
});

test('the portal gives no data without signing in and stays out of search engines', async () => {
  for (const path of ['/api/members', '/api/board-users']) expect((await ask(hosts.portal, path)).status, path).toBe(403);
  expect((await ask(hosts.portal, '/cms/login')).headers['x-robots-tag']).toContain('noindex');
});
