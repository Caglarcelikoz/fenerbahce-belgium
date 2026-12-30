import { NextResponse, type NextRequest } from 'next/server';
import { env } from '@/shared/env';
import { answerFor, hostOf } from '@/shared/hosts';

export function proxy(request: NextRequest) {
  const host = hostOf(request.headers.get('host'), { site: env.siteUrl, portal: env.portalUrl });
  const answer = answerFor(host, request.nextUrl.pathname);

  const response =
    answer === 'serve' ? NextResponse.next()
    : answer === 'portal-start' ? NextResponse.redirect(new URL('/cms', env.portalUrl))
    // Refused here, before any page or API code runs.
    : new NextResponse('Sayfa bulunamadı', { status: 404, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });

  if (host !== 'site') response.headers.set('X-Robots-Tag', 'noindex, nofollow');
  return response;
}

// Everything except compiled scripts and styles, which hold no data and are used by both addresses.
export const config = { matcher: ['/((?!_next/static/).*)'] };
