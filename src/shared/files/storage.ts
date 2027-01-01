import { env } from '@/shared/env';
import { signedLink, type StorageKey } from './sign';

/** Private: portraits and identity documents, never with a public address. Public: photos of the site. Each has its own key. */
export type Bucket = 'private' | 'public';

/** Where the stand-in for R2 listens on this computer. */
export const standInPort = () => Number(new URL(env.portalUrl).port) + 1000;

const VARIABLES = {
  private: ['R2_ACCOUNT_ID', 'R2_PRIVATE_KEY_ID', 'R2_PRIVATE_SECRET'],
  public: ['R2_ACCOUNT_ID', 'R2_PUBLIC_KEY_ID', 'R2_PUBLIC_SECRET'],
} as const;

export function storageOf(bucket: Bucket): { address: string; key: StorageKey } {
  if (!process.env.VERCEL) return { address: `http://localhost:${standInPort()}/fenerbahce-belgium-${bucket}`, key: { id: bucket, secret: `local-${bucket}` } };
  const [account, id, secret] = VARIABLES[bucket].map((name) => {
    const value = process.env[name]?.trim();
    if (!value) throw new Error(`${name} is missing.`);
    return value;
  });
  // The address for buckets that stay in the European Union.
  return { address: `https://${account}.eu.r2.cloudflarestorage.com/fenerbahce-belgium-${bucket}`, key: { id, secret } };
}

async function send(method: string, bucket: Bucket, name: string, init?: RequestInit) {
  const { address, key } = storageOf(bucket);
  const response = await fetch(signedLink(method, `${address}/${name}`, key, 60), { method, cache: 'no-store', signal: AbortSignal.timeout(20_000), ...init });
  // Without the address: it is a key to the file for a minute.
  if (!response.ok) throw new Error(`Storage refused ${method} in ${bucket}: ${response.status}`);
  return response;
}

export const putFile = (bucket: Bucket, name: string, content: Uint8Array<ArrayBuffer>, type: string) => send('PUT', bucket, name, { body: content, headers: { 'content-type': type, ...(bucket === 'public' && { 'cache-control': 'public, max-age=31536000, immutable' }) } });

/** As text a page can hold, for a picture that has to work without a connection. */
export async function readAsData(name: string) {
  const response = await send('GET', 'private', name);
  return `data:${response.headers.get('content-type')};base64,${Buffer.from(await response.arrayBuffer()).toString('base64')}`;
}

/** Also fine when the file is already gone. */
export const removeFile = (bucket: Bucket, name: string) => send('DELETE', bucket, name);

const LINK_SECONDS = 60;

/** Opens one private file for a minute. Check first who asks. */
export function privateLink(name: string) {
  const { address, key } = storageOf('private');
  return signedLink('GET', `${address}/${name}`, key, LINK_SECONDS, { extra: { 'response-cache-control': 'private, no-store', 'response-content-disposition': 'inline' } });
}
