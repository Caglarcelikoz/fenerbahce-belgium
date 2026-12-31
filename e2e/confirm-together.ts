// Used by members.spec.ts: confirms first payments and adds exempt children at the same moment, one renewal twice at once, and one payment sent twice.
import config from '@payload-config';
import { getPayload } from 'payload';
import { env } from '@/shared/env';
import { isLocalDatabase } from '@/shared/local-database';
import { recordPayment } from '@/shared/payments/payments';

if (!isLocalDatabase(env.databaseUrl)) throw new Error('Only on this computer.');
const payload = await getPayload({ config });
const pay = async (memberId: number, paidOn: string, second = false) => (await recordPayment(payload, { memberId, amount: 80, paidOn, confirmedOn: paidOn, method: 'bank', second })).period;
const people = await Promise.all(Array.from({ length: 8 }, (_, i) => payload.create({ collection: 'members', data: { accountStatus: 'none', firstName: `Aynı an ${i}`, lastName: 'Deneme Numara', feeType: 'standard' } })));
const [first, children] = await Promise.all([
  Promise.all(people.map(({ id }) => pay(id, '2026-03-15'))),
  Promise.all(Array.from({ length: 4 }, (_, i) => payload.create({ collection: 'members', data: { accountStatus: 'none', firstName: `Çocuk ${i}`, lastName: 'Deneme Numara', feeType: 'child' } }))),
]);
const twice = await Promise.all([pay(people[0].id, '2026-04-01', true), pay(people[0].id, '2026-04-01', true)]);
const sentTwice = await Promise.allSettled([pay(people[1].id, '2026-04-01'), pay(people[1].id, '2026-04-01')]);
console.log(`RESULT ${JSON.stringify({ first, children: children.map(({ memberNumber }) => memberNumber), twice, sentTwice: sentTwice.map(({ status }) => status).sort() })}`);
process.exit(0);
