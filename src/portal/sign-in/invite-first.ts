// pnpm board-user "Ad Soyad" adres@example.com
// The first Board User cannot be invited from the portal, because nobody can sign in yet.
import config from '@payload-config';
import { getPayload } from 'payload';
import { invite } from './accounts';

const [name, email] = process.argv.slice(-2);
if (!email?.includes('@') || name.includes('/')) throw new Error('Use: pnpm board-user "Ad Soyad" adres@example.com');
await invite(await getPayload({ config }), { name, email, role: 'administrator' });
process.exit(0);
