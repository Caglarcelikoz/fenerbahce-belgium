import { withPayload } from '@payloadcms/next/withPayload';
import type { NextConfig } from 'next';

const dev = process.env.NODE_ENV === 'development';

const securityHeaders = [
  {
    key: 'Content-Security-Policy',
    value: [
      "default-src 'self'",
      `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ''}`, // Next.js puts page data in inline scripts
      "style-src 'self' 'unsafe-inline'",
      // Photos come from storage: private ones with a signed link, those of the site from the public address. The CMS shows a chosen photo before it is sent (blob).
      `img-src 'self' data: blob: ${process.env.VERCEL ? `https://*.eu.r2.cloudflarestorage.com ${process.env.R2_PUBLIC_URL?.trim() ?? ''}` : 'http://localhost:*'}`,
      "frame-src 'self' https://www.youtube-nocookie.com https://www.google.com/maps/embed/", // only after a click
      "object-src 'none'",
      "base-uri 'none'",
      "form-action 'self'",
      "frame-ancestors 'none'",
    ].join('; '),
  },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
];

const config: NextConfig = {
  poweredByHeader: false,
  // Next.js must not write its own texts into our AGENTS.md.
  agentRules: false,
  experimental: { agentUpgrade: false, serverActions: { bodySizeLimit: '4200kb' } }, // a file of 4 MB; the host stops at 4.5
  // The image resizer may only read pictures that are part of the build, never an address of the portal.
  images: { localPatterns: [{ pathname: '/_next/static/media/**' }] },
  headers: async () => [
    { source: '/(.*)', headers: securityHeaders },
    // Search engines should only know the real domain.
    { source: '/(.*)', has: [{ type: 'host', value: '.*\\.vercel\\.app' }], headers: [{ key: 'X-Robots-Tag', value: 'noindex' }] },
  ],
};

const { headers, ...rest } = withPayload(config);

export default {
  ...rest,
  // Payload asks the browser for its colour scheme on every page, which costs visitors an extra round trip. Only the portal needs it.
  headers: async () => (await headers!()).map((rule) => (rule.source === '/:path*' ? { ...rule, source: '/cms/:path*' } : rule)),
} satisfies NextConfig;
