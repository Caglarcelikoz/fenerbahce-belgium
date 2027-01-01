import { NextResponse, type NextRequest } from 'next/server';
import { env } from '@/shared/env';
import { GATE_COOKIE, GATE_DAYS, GATE_PATH, gateFor, gatePage, ownAddress, same } from '@/shared/gate';
import { answerFor, type Host, hostOf } from '@/shared/hosts';
import { isLanguage, preferredLanguage } from '@/shared/languages/languages';
import { MEMBER_COOKIE, memberCookie } from '@/shared/member-access/cookie';

const HOURLY = '/api/hourly';

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (pathname === HOURLY && request.method === 'GET') return NextResponse.next(); // the host's scheduler, which knows no password; the route asks for its secret
  const host = hostOf(request.headers.get('host'), { site: env.siteUrl, portal: env.portalUrl });
  const refused = host && (await gate(request, host));
  if (refused) return refused;
  const response = respond();
  if (host !== 'site' || process.env.SITE_PASSWORD) response.headers.set('X-Robots-Tag', 'noindex, nofollow');
  // Every visit to a member page keeps the member signed in for longer (S2). Whether the session is still good is for the page to say.
  const [, language, page] = pathname.split('/');
  const session = request.cookies.get(MEMBER_COOKIE)?.value;
  if (host === 'site' && session && request.method === 'GET' && isLanguage(language) && page === 'uyem') response.cookies.set(MEMBER_COOKIE, session, memberCookie(env.siteUrl));
  return response;

  function respond() {
    switch (answerFor(host, pathname)) {
      case 'serve':
        return NextResponse.next();
      case 'choose-language': {
        const url = request.nextUrl.clone();
        url.pathname = `/${preferredLanguage(request.headers.get('accept-language'))}${pathname === '/' ? '' : pathname}`;
        const redirect = NextResponse.redirect(url);
        redirect.headers.set('Vary', 'Accept-Language');
        return redirect;
      }
      case 'portal-page': {
        const url = request.nextUrl.clone();
        url.pathname = pathname === '/' ? '/portal' : `/portal${pathname}`;
        return NextResponse.rewrite(url);
      }
      case 'portal-sign-in': {
        const url = new URL('/giris', env.portalUrl);
        const next = request.nextUrl.searchParams.get('redirect');
        if (next) url.searchParams.set('devam', next);
        return NextResponse.redirect(url);
      }
      case 'portal-account':
        return NextResponse.redirect(new URL('/hesabim', env.portalUrl));
      case 'not-found':
        // Refused here, before any page or API code runs.
        return new NextResponse('Sayfa bulunamadı', { status: 404, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
    }
  }
}

/** The shared password before launch. Gives nothing back when the visitor may go on. */
async function gate(request: NextRequest, host: Host) {
  const settings = gateFor(process.env);
  if (settings.state === 'open') return;
  const headers = { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' };
  if (settings.state === 'locked') return new NextResponse('Kapalı', { status: 503, headers: { ...headers, 'Content-Type': 'text/plain; charset=utf-8' } });
  if (same(request.cookies.get(GATE_COOKIE)?.value, settings.pass)) return;

  const { pathname, search } = request.nextUrl;
  let next = pathname + search;
  const sent = request.method === 'POST' && pathname === GATE_PATH;
  if (sent) {
    const base = host === 'portal' ? env.portalUrl : env.siteUrl;
    const form = await request.formData().catch(() => new FormData());
    const wanted = ownAddress(String(form.get('next') ?? ''), base);
    if (same(String(form.get('password') ?? ''), settings.password)) {
      const response = NextResponse.redirect(wanted, { status: 303, headers });
      response.cookies.set(GATE_COOKIE, settings.pass, { httpOnly: true, secure: base.startsWith('https:'), sameSite: 'lax', path: '/', maxAge: GATE_DAYS * 86_400 });
      return response;
    }
    next = wanted.pathname + wanted.search;
  }
  return new NextResponse(gatePage({ next, wrong: sent }), { status: 401, headers: { ...headers, 'Content-Type': 'text/html; charset=utf-8' } });
}

// Everything except compiled scripts and styles, which hold no data and are used by both addresses.
export const config = { matcher: ['/((?!_next/static/).*)'] };
