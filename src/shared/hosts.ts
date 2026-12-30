// One app answers on two addresses. This file decides what each address may show.

export type Host = 'site' | 'portal';
export type Answer = 'serve' | 'portal-start' | 'not-found';

/** Everything that belongs to the portal. The site never serves these, the portal serves nothing else. */
export const PORTAL_PATHS = ['/cms', '/api'];

/** Needed by the pages of both addresses. */
const SHARED_PATHS = ['/_next'];

const within = (path: string, bases: string[]) => bases.some((base) => path === base || path.startsWith(`${base}/`));

export function hostOf(header: string | null, urls: { site: string; portal: string }): Host | null {
  const host = header?.toLowerCase();
  if (host === new URL(urls.site).host) return 'site';
  if (host === new URL(urls.portal).host) return 'portal';
  return null;
}

export function answerFor(host: Host | null, rawPath: string): Answer {
  let path: string;
  try {
    // The same address can be written in several ways: /%63ms and //cms are /cms.
    path = decodeURIComponent(rawPath).replace(/\/{2,}/g, '/').toLowerCase();
  } catch {
    return 'not-found';
  }

  if (host === 'site') return within(path, PORTAL_PATHS) ? 'not-found' : 'serve';
  if (host === 'portal') {
    if (path === '/') return 'portal-start';
    return within(path, [...PORTAL_PATHS, ...SHARED_PATHS]) ? 'serve' : 'not-found';
  }
  return 'not-found';
}
