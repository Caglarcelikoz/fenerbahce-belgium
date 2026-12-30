import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { deliver, mailConnected, MailError } from './mail';

const mail = { to: 'iemand@example.com', subject: 's', text: 't', key: 'message-1' };
const answer = (status: number, body: object = {}, headers = {}) => vi.fn(async () => Response.json(body, { status, headers }));
const failure = async () => deliver(mail).then(() => undefined, (error: unknown) => error as MailError);

beforeEach(() => {
  vi.stubEnv('VERCEL', '1');
  vi.stubEnv('RESEND_API_KEY', 'test');
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

it('sends with a key, so Resend never sends the same message twice', async () => {
  const fetch = answer(200);
  vi.stubGlobal('fetch', fetch);
  await deliver(mail);
  const [url, { headers, body }] = fetch.mock.calls[0] as unknown as [string, { headers: Record<string, string>; body: string }];
  expect(url).toBe('https://api.resend.com/emails');
  expect(headers['idempotency-key']).toBe('message-1');
  expect(JSON.parse(body)).toMatchObject({ to: mail.to, subject: 's', text: 't' });
  expect(body).not.toContain('message-1');
});

it.each([[400, undefined], [422, undefined], [401, 1800], [403, 1800], [500, 1800], [429, 1]])('after %i it tries again in %s seconds', async (status, again) => {
  vi.stubGlobal('fetch', answer(status, { name: 'some_error', message: `secret ${mail.to}` }));
  const error = await failure();
  expect(error).toBeInstanceOf(MailError);
  expect(error?.again).toBe(again);
  expect(error?.message).not.toContain(mail.to);
});

it('tries again when the service cannot be reached', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('fetch failed'); }));
  expect((await failure())?.again).toBe(1800);
});

it('waits online while there is no key', async () => {
  vi.stubEnv('RESEND_API_KEY', '');
  expect(mailConnected()).toBe(false);
  expect((await failure())?.again).toBeGreaterThan(0);
});
