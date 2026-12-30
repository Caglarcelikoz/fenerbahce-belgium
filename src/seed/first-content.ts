// Runs at every release: the site needs its first menus and texts. No users and no members, and never over what the board wrote.
import config from '@payload-config';
import { getPayload } from 'payload';
import { fillSite } from './site';

if (await fillSite(await getPayload({ config }))) console.log('First menus and texts of the site loaded.');
process.exit(0);
