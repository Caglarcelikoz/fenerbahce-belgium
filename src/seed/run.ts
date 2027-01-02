import config from '@payload-config';
import { getPayload } from 'payload';
import { env } from '@/shared/env';
import { isLocalDatabase } from '@/shared/local-database';
import { today } from '@/shared/members/periods';
import { recordPayment } from '@/shared/payments/payments';
import { feeOn } from '@/shared/payments/rules';
import { secondBoardUser, seedBoardUser, seedEditor, seedMembers } from './data';
import { seedClubNews } from './club-news';
import { seedEvents } from './events';
import { exampleFees, fillFees } from './fees';
import { seedMatches } from './matches';
import { seedMessages } from './messages';
import { fillForm } from './form';
import { openStorage, seedNews } from './news';
import { fillPages, seedPages } from './pages';
import { fillSite } from './site';
import { seedSponsors } from './sponsors';

if (!isLocalDatabase(env.databaseUrl)) throw new Error('Seed data only goes into a database on this computer.');

const payload = await getPayload({ config });
await openStorage();
const [users, members] = await Promise.all([payload.count({ collection: 'board-users' }), payload.count({ collection: 'members' })]);

// The example that Belgian banks use in their own documents. Never online: a real member could pay to it.
if (!(await payload.findGlobal({ slug: 'payment-details' })).iban) await payload.updateGlobal({ slug: 'payment-details', data: { accountName: 'BELCIKA FENERBAHCELILER DERNEGI ASBL', iban: 'BE68 5390 0754 7034' } });

if (users.totalDocs || members.totalDocs) {
  console.log('The database already has data. Start over with pnpm db:reset.');
} else {
  for (const user of [seedBoardUser, secondBoardUser, seedEditor]) {
    await payload.create({ collection: 'board-users', data: { ...user, passwordSetAt: new Date().toISOString() } });
  }
  const thisYear = new Date().getFullYear();
  await fillFees(payload, [thisYear - 3, thisYear]);
  for (const { paid, deactivatedOn, deactivationReason, parts, ...data } of seedMembers()) {
    const { id } = await payload.create({ collection: 'members', data: { accountStatus: 'none', ...data } });
    const fee = feeOn([{ year: 0, ...exampleFees }], data.feeType, today()) ?? 0;
    for (const [i, paidOn] of paid.entries()) await recordPayment(payload, { memberId: id, amount: parts?.[i] ?? fee, paidOn, method: i ? 'cash' : 'bank', confirmedOn: paidOn });
    if (deactivatedOn) await payload.update({ collection: 'members', id, data: { deactivatedOn, deactivationReason } });
  }
  const person = async (firstName: string) => (await payload.find({ collection: 'members', where: { firstName: { equals: firstName } }, limit: 1, depth: 0, select: {} })).docs[0].id;
  const [deniz, isil, ege] = [await person('Deniz'), await person('Işıl'), await person('Ege')];
  await payload.create({ collection: 'family-links', data: { member: deniz, relative: isil, kind: 'adult', state: 'linked' } });
  await payload.create({ collection: 'family-links', data: { member: deniz, relative: ege, kind: 'child', state: 'linked' } });
  await seedMessages(payload);
  await seedNews(payload);
  await seedSponsors(payload);
  await seedClubNews(payload);
  await seedMatches(payload);
  await seedEvents(payload);
  console.log('Fictional data loaded.');
}
if (await fillFees(payload)) console.log('First fee amounts loaded.');
if (await fillSite(payload)) console.log('First menus and texts of the site loaded.');
if (await fillPages(payload)) {
  await seedPages(payload);
  console.log('First pages loaded, with example texts.');
}
if (await fillForm(payload, true)) console.log('Application form opened with example questions.');
process.exit(0);
