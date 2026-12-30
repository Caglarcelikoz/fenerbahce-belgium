import config from '@payload-config';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { getPayload } from 'payload';
import { cache } from 'react';

export const payloadClient = () => getPayload({ config });

export const currentBoardUser = cache(async () => {
  const { user } = await (await payloadClient()).auth({ headers: await headers() });
  // Payload adds the id of the session, but its types leave it out.
  return user?.collection === 'board-users' ? (user as typeof user & { _sid?: string }) : null;
});

export async function requireBoardUser() {
  return (await currentBoardUser()) ?? redirect('/giris');
}
