import type { Payload, Where } from 'payload';

type Task = { title: string; link: string; dueOn: string };

/** Something the board has to look at. The same one is not added twice while it is open. */
export async function addTask(payload: Payload, task: Task) {
  const open: Where = { and: [{ link: { equals: task.link } }, { title: { equals: task.title } }, { done: { equals: false } }] };
  const { docs: [present] } = await payload.find({ collection: 'tasks', where: open, limit: 1, depth: 0 });
  if (present) await payload.update({ collection: 'tasks', id: present.id, data: { dueOn: task.dueOn } });
  else await payload.create({ collection: 'tasks', data: { ...task, area: 'tickets', done: false } });
}

export const finishTasks = (payload: Payload, link: string, title?: string) =>
  payload.update({ collection: 'tasks', where: { and: [{ link: { equals: link } }, { done: { equals: false } }, ...(title ? [{ title: { equals: title } }] : [])] }, data: { done: true } });
