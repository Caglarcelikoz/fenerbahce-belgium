// Used by members.spec.ts: confirms first payments of several people at the same moment, and one renewal twice at once.
import config from '@payload-config';
import { getPayload } from 'payload';
import { env } from '@/shared/env';
import { isLocalDatabase } from '@/shared/local-database';
import { addPeriod } from '@/shared/members/register';

if (!isLocalDatabase(env.databaseUrl)) throw new Error('Only on this computer.');
const payload = await getPayload({ config });
const people = await Promise.all(Array.from({ length: 8 }, (_, i) => payload.create({ collection: 'members', data: { accountStatus: 'none', firstName: `Aynı an ${i}`, lastName: 'Deneme Numara', feeType: 'standard' } })));
const first = await Promise.all(people.map(({ id }) => addPeriod(payload, id, '2026-03-15')));
const twice = await Promise.all([addPeriod(payload, people[0].id, '2026-04-01'), addPeriod(payload, people[0].id, '2026-04-01')]);
console.log(`RESULT ${JSON.stringify({ first, twice })}`);
process.exit(0);
