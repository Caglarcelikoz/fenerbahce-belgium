import { request } from '@playwright/test';

/** Payload starts at the first request. Let that be one to the API: the pages must work with a Payload that they did not start themselves. */
export default async function apiFirst() {
  const api = await request.newContext();
  const { status } = await api.get('http://portal.localhost:3101/api/members').then((answer) => ({ status: answer.status() }));
  if (status !== 403) throw new Error(`The API answered ${status} instead of 403.`);
  await api.dispose();
}
