import { NextResponse, type NextRequest } from 'next/server';
import { env } from '@/shared/env';
import { answerFor, hostOf } from '@/shared/hosts';

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const host = hostOf(request.headers.get('host'), { site: env.siteUrl, portal: env.portalUrl });
  const response = respond();
  if (host !== 'site') response.headers.set('X-Robots-Tag', 'noindex, nofollow');
  return response;

  function respond() {
    switch (answerFor(host, pathname)) {
      case 'serve':
        return NextResponse.next();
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
      case 'not-found':
        // Refused here, before any page or API code runs.
        return new NextResponse('Sayfa bulunamadı', { status: 404, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
    }
  }
}

// Everything except compiled scripts and styles, which hold no data and are used by both addresses.
export const config = { matcher: ['/((?!_next/static/).*)'] };
