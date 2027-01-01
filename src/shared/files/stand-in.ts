import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import path from 'node:path';
import { signature } from './sign';
import { standInPort, storageOf } from './storage';

/** Plays R2 on this computer and in the tests: the same signed addresses, with files in the folder `.files`. */
export function startStandIn() {
  const port = standInPort();
  const server = createServer(async (request, response) => {
    const answer = (status: number, body?: string | Buffer, headers = {}) => response.writeHead(status, headers).end(body);
    try {
      const url = new URL(request.url ?? '/', `http://localhost:${port}`);
      const [, bucket, name] = /^\/fenerbahce-belgium-(private|public)\/([\w-]+\/[\w-]+\.[a-z]+)$/.exec(url.pathname) ?? [];
      if (!bucket) return answer(400);
      const { key } = storageOf(bucket as 'private' | 'public');
      const given = url.searchParams;
      const open = bucket === 'public' && request.method === 'GET' && !given.size;
      const signedOn = Date.parse((given.get('X-Amz-Date') ?? '').replace(/^(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d)Z$/, '$1-$2-$3T$4:$5:$6Z'));
      const inTime = Date.now() < signedOn + Number(given.get('X-Amz-Expires')) * 1000;
      if (!open && (!inTime || given.get('X-Amz-Credential')?.split('/')[0] !== key.id || given.get('X-Amz-Signature') !== signature(request.method!, url, key.secret))) return answer(403);

      const file = path.join('.files', String(port), bucket, name);
      if (request.method === 'PUT') {
        await mkdir(path.dirname(file), { recursive: true });
        await writeFile(file, await Array.fromAsync(request).then((parts) => Buffer.concat(parts)));
        await writeFile(`${file}.type`, request.headers['content-type'] ?? '');
        return answer(200);
      }
      if (request.method === 'DELETE') {
        await Promise.all([rm(file, { force: true }), rm(`${file}.type`, { force: true })]);
        return answer(204);
      }
      const content = await readFile(file).catch(() => null);
      if (!content) return answer(404);
      answer(200, content, { 'content-type': await readFile(`${file}.type`, 'utf8'), 'cache-control': given.get('response-cache-control') ?? (open ? 'public, max-age=31536000, immutable' : 'no-store') });
    } catch (error) {
      console.error(error);
      answer(500);
    }
  });
  server.on('error', (error) => console.warn(`No local file storage on port ${port}: ${error.message}`));
  server.listen(port, 'localhost').unref();
}
