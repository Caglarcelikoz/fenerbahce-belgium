import { createHash, createHmac } from 'node:crypto';

// Signature Version 4 of S3, in the query of the address. The key itself never leaves the server.

const hmac = (key: string | Buffer, text: string) => createHmac('sha256', key).update(text).digest();
const encode = (text: string) => encodeURIComponent(text).replace(/[!'()*]/g, (sign) => `%${sign.charCodeAt(0).toString(16).toUpperCase()}`);

export type StorageKey = { id: string; secret: string };

/** The signature that belongs to this method and address. Also used by the stand-in on this computer, to check one. */
export function signature(method: string, url: URL, secret: string) {
  const query = [...url.searchParams].filter(([name]) => name !== 'X-Amz-Signature').map(([name, value]) => `${encode(name)}=${encode(value)}`).sort().join('&');
  const request = [method, url.pathname, query, `host:${url.host}`, '', 'host', 'UNSIGNED-PAYLOAD'].join('\n');
  const scope = (url.searchParams.get('X-Amz-Credential') ?? '').split('/').slice(1);
  const text = ['AWS4-HMAC-SHA256', url.searchParams.get('X-Amz-Date'), scope.join('/'), createHash('sha256').update(request).digest('hex')].join('\n');
  return hmac(scope.reduce<string | Buffer>((key, part) => hmac(key, part), `AWS4${secret}`), text).toString('hex');
}

/** An address that does one thing with one file, for so many seconds. */
export function signedLink(method: string, address: string, key: StorageKey, seconds: number, { extra = {}, region = 'auto', now = new Date() }: { extra?: Record<string, string>; region?: string; now?: Date } = {}) {
  const url = new URL(address);
  const time = now.toISOString().replace(/[-:]|\.\d+/g, '');
  const params = { ...extra, 'X-Amz-Algorithm': 'AWS4-HMAC-SHA256', 'X-Amz-Credential': `${key.id}/${time.slice(0, 8)}/${region}/s3/aws4_request`, 'X-Amz-Date': time, 'X-Amz-Expires': String(seconds), 'X-Amz-SignedHeaders': 'host' };
  for (const [name, value] of Object.entries(params)) url.searchParams.set(name, value);
  url.searchParams.set('X-Amz-Signature', signature(method, url, key.secret));
  return url.href;
}
