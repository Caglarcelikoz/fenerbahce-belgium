import { sql } from '@payloadcms/db-postgres';
import { createLocalReq, type Payload, type PayloadRequest, type TypedUser } from 'payload';
import type { Application } from '@/payload-types';
import { databaseOf } from '@/shared/database';
import { storedDay, today } from '@/shared/members/periods';
import { together } from '@/shared/members/register';

const ANSWER_WITHIN_DAYS = 7;

/** Everything about one application happens one at a time. Whoever makes the change writes its own log entry. */
export async function changeApplication<Result>(payload: Payload, id: number, by: TypedUser | undefined, work: (change: { req: PayloadRequest; application: Application }) => Promise<Result>) {
  const req = await createLocalReq({ user: by, context: { logAs: false } }, payload);
  return together(req, async () => {
    await (await databaseOf(payload, req)).execute(sql`SELECT id FROM applications WHERE id = ${id} FOR UPDATE`);
    return work({ req, application: await payload.findByID({ collection: 'applications', id, depth: 0, req }) });
  });
}

export const pageOf = (application: number) => `/basvurular/${application}`;

export const addTask = (payload: Payload, req: PayloadRequest, application: number, title: string) =>
  payload.create({ collection: 'tasks', data: { area: 'members', title, link: pageOf(application), dueOn: storedDay(new Date(Date.parse(today()) + ANSWER_WITHIN_DAYS * 86_400_000).toISOString().slice(0, 10)), done: false }, req });

export const closeTasks = (payload: Payload, req: PayloadRequest, application: number) =>
  payload.update({ collection: 'tasks', where: { and: [{ link: { equals: pageOf(application) } }, { done: { equals: false } }] }, data: { done: true }, req });
