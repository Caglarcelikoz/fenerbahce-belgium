// Runs at every release: the site needs its first menus and texts, and the portal its first fee amounts. No users and no members, and never over what the board wrote.
import config from '@payload-config';
import { getPayload } from 'payload';
import { fillFees } from './fees';
import { fillSite } from './site';

const payload = await getPayload({ config });
if (await fillFees(payload)) console.log('First fee amounts loaded.');
if (await fillSite(payload)) console.log('First menus and texts of the site loaded.');
process.exit(0);
