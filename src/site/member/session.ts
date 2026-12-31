import 'server-only';
import config from '@payload-config';
import { cookies, headers } from 'next/headers';
import { notFound, redirect } from 'next/navigation';
import { getPayload } from 'payload';
import { cache } from 'react';
import { env } from '@/shared/env';
import { hostOf } from '@/shared/hosts';
import type { Language } from '@/shared/languages/languages';
import { MEMBER_COOKIE } from '@/shared/member-access/cookie';
import { readSession } from '@/shared/member-access/store';
import { fingerprint } from '@/shared/secrets';

export const payloadClient = () => getPayload({ config });

/** Asked once per page. Knows only the session and the member; each page reads just what it shows. */
export const currentMember = cache(async () => {
  const token = (await cookies()).get(MEMBER_COOKIE)?.value;
  return (token && (await readSession(await payloadClient(), fingerprint('member-session', token)))) || null;
});

export const requireMember = async (language: Language) => (await currentMember()) ?? redirect(`/${language}/giris`);

/** For server functions of the site: they can be called from any address, so the proxy alone is not enough. */
export async function siteOnly() {
  if (hostOf((await headers()).get('host'), { site: env.siteUrl, portal: env.portalUrl }) !== 'site') notFound();
}

/** Where a request comes from, to limit how many codes one place can ask for. Online the host fills this in. */
export const sourceOf = async () => (await headers()).get('x-forwarded-for')?.split(',')[0].trim() || 'unknown';
