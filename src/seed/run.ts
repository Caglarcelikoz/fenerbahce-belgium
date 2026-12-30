import config from '@payload-config';
import { getPayload } from 'payload';
import { env } from '@/shared/env';
import { isLocalDatabase } from '@/shared/local-database';
import { addPeriod } from '@/shared/members/register';
import { secondBoardUser, seedBoardUser, seedEditor, seedMembers } from './data';
import { seedMessages } from './messages';
import { fillSite } from './site';

if (!isLocalDatabase(env.databaseUrl)) throw new Error('Seed data only goes into a database on this computer.');

const payload = await getPayload({ config });
const [users, members] = await Promise.all([payload.count({ collection: 'board-users' }), payload.count({ collection: 'members' })]);

if (users.totalDocs || members.totalDocs) {
  console.log('The database already has data. Start over with pnpm db:reset.');
} else {
  for (const user of [seedBoardUser, secondBoardUser, seedEditor]) {
    await payload.create({ collection: 'board-users', data: { ...user, passwordSetAt: new Date().toISOString() } });
  }
  for (const { paid, ...data } of seedMembers()) {
    const { id } = await payload.create({ collection: 'members', data: { accountStatus: 'none', ...data } });
    for (const day of paid) await addPeriod(payload, id, day);
  }
  await seedMessages(payload);
  console.log('Fictional data loaded.');
}
if (await fillSite(payload)) console.log('First menus and texts of the site loaded.');
process.exit(0);
