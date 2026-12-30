// The first Board User cannot be invited from the portal, because nobody can sign in yet.
// By hand: pnpm board-user "Ad Soyad" adres@example.com
// Online: every release reads FIRST_BOARD_USER, "Ad Soyad <adres@example.com>". The release log is no place for the address or the link.
import config from '@payload-config';
import { getPayload } from 'payload';
import { MailError } from '@/shared/mail';
import { invite, inviteFirst } from './accounts';

const [name, email] = process.argv.slice(-2);
const setting = process.env.FIRST_BOARD_USER;

if (email?.includes('@') && !name.includes('/')) {
  await invite(await getPayload({ config }), { name, email, role: 'administrator' });
} else if (setting) {
  const [, first, address] = /^\s*([^<>]+?)\s*<([^\s<>]+@[^\s<>]+)>\s*$/.exec(setting) ?? [];
  if (!address) console.warn('FIRST_BOARD_USER is not written as: Ad Soyad <adres@example.com>. Nobody was invited.');
  else {
    try {
      const invited = await inviteFirst(await getPayload({ config }), { name: first, email: address });
      console.log(invited ? 'The first board user was invited.' : 'There is a board user already. Nobody was invited.');
    } catch (error) {
      // The site itself is fine, so the release goes on. The next one tries again.
      if (!(error instanceof MailError)) throw error;
      console.warn(`The invitation could not be sent: ${error.message}`);
    }
  }
} else if (!process.env.VERCEL) {
  throw new Error('Use: pnpm board-user "Ad Soyad" adres@example.com');
}
process.exit(0);
