import config from '@payload-config';
import { headers } from 'next/headers';
import { notFound, redirect } from 'next/navigation';
import { getPayload } from 'payload';
import { cache } from 'react';
import { type Area, levelOf, reaches, readLevels } from '@/shared/roles/roles';

export const payloadClient = () => getPayload({ config });

export const currentBoardUser = cache(async () => {
  const { user } = await (await payloadClient()).auth({ headers: await headers() });
  // Payload adds the id of the session, but its types leave it out.
  return user?.collection === 'board-users' && !user.blockedAt ? (user as typeof user & { _sid?: string }) : null;
});

export async function requireBoardUser() {
  return (await currentBoardUser()) ?? redirect('/giris');
}

export const savedLevels = cache(async () => readLevels((await (await payloadClient()).findGlobal({ slug: 'role-levels', depth: 0 })).levels));

export const mayI = async (area: Area, needed: 'view' | 'edit') => reaches(levelOf(await currentBoardUser(), area, await savedLevels()), needed);

/** For pages and server functions: without the level, the page does not exist. */
export async function requireLevel(area: Area, needed: 'view' | 'edit') {
  const user = await requireBoardUser();
  if (!(await mayI(area, needed))) notFound();
  return user;
}
