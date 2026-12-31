import { randomUUID } from 'node:crypto';
import { privateLink, putFile, removeFile, storageOf } from './storage';
import { signedLink } from './sign';

// Part of every release: stops it when the storage is not set up right. Shows no keys and no addresses.

const name = `release-check/${randomUUID()}.txt`;
const get = (address: string) => fetch(address, { cache: 'no-store', signal: AbortSignal.timeout(20_000) });
const wrong: string[] = [];
const must = (right: boolean, what: string) => { if (!right) wrong.push(what); };

if (process.env.VERCEL) {
  for (const bucket of ['private', 'public'] as const) {
    try {
      await putFile(bucket, name, new TextEncoder().encode(bucket), 'text/plain');
      const { address } = storageOf(bucket);
      must(!(await get(`${address}/${name}`)).ok, `the ${bucket} bucket opens without a signature`);
      const other = storageOf(bucket === 'private' ? 'public' : 'private').key;
      must(!(await get(signedLink('GET', `${address}/${name}`, other, 60))).ok, `the key of the other bucket opens the ${bucket} bucket`);
      if (bucket === 'private') must((await (await get(privateLink(name))).text()) === bucket, 'a signed link does not open a private file');
      else {
        const site = process.env.R2_PUBLIC_URL?.trim().replace(/\/$/, '');
        must(!!site?.startsWith('https://') && (await (await get(`${site}/${name}`)).text()) === bucket, 'R2_PUBLIC_URL does not show the public bucket');
      }
      await removeFile(bucket, name);
    } catch (error) {
      wrong.push(`${bucket}: ${error instanceof Error ? error.message : 'unknown error'}`);
    }
  }
  if (wrong.length) {
    console.error(`File storage is not right:\n- ${wrong.join('\n- ')}`);
    process.exit(1);
  }
  console.log('File storage is right.');
}
process.exit(0);
