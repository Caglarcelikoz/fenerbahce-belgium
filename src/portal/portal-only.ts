import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { env } from '@/shared/env';
import { hostOf } from '@/shared/hosts';

/** For server functions of the portal: they can be called from any address, so the proxy alone is not enough. */
export async function portalOnly() {
  const host = hostOf((await headers()).get('host'), { site: env.siteUrl, portal: env.portalUrl });
  if (host !== 'portal') notFound();
}
