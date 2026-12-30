import { isLanguage } from './languages/languages';

// One app answers on two addresses. This file decides what each address may show.

export type Host = 'site' | 'portal';
export type Answer = 'serve' | 'choose-language' | 'portal-page' | 'portal-sign-in' | 'portal-account' | 'not-found';

/** The folders of the portal in `src/app`. The site never serves them. */
const PORTAL_FOLDERS = ['/portal', '/cms', '/api'];

/** Payload's own sign-in screens. Ours replace them, because Payload has no second step. */
const PAYLOAD_SIGN_IN = ['/cms/login', '/cms/forgot', '/cms/reset', '/cms/create-first-user'];

const within = (path: string, bases: string[]) => bases.some((base) => path === base || path.startsWith(`${base}/`));

export function hostOf(header: string | null, urls: { site: string; portal: string }): Host | null {
  const host = header?.toLowerCase();
  if (host === new URL(urls.site).host) return 'site';
  if (host === new URL(urls.portal).host) return 'portal';
  return null;
}

export function answerFor(host: Host | null, path: string): Answer {
  if (host === 'site') {
    try {
      // The same address can be written in several ways: /%63ms and //cms are /cms.
      const plain = decodeURIComponent(path).replace(/\/{2,}/g, '/').toLowerCase();
      if (within(plain, PORTAL_FOLDERS)) return 'not-found';
      // Every page has its language in front: /tr/haberler. A name with a dot is a file.
      const isFile = plain.split('/').at(-1)!.includes('.');
      return isFile || within(plain, ['/_next']) || isLanguage(path.split('/')[1]) ? 'serve' : 'choose-language';
    } catch {
      return 'not-found';
    }
  }
  if (host === 'portal') {
    if (within(path, PAYLOAD_SIGN_IN)) return 'portal-sign-in';
    if (within(path, ['/cms/account'])) return 'portal-account'; // the page Hesabım says the same, and fits on a phone
    if (within(path, ['/cms', '/api', '/_next'])) return 'serve';
    return 'portal-page'; // looked up in the portal folder, so a page of the site can never appear here
  }
  return 'not-found';
}
