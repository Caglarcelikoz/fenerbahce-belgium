// Runs at every release: the site needs its first menus and texts, and the portal its first fee amounts. No users and no members, and never over what the board wrote.
import config from '@payload-config';
import { getPayload } from 'payload';
import { fillFees } from './fees';
import { fillForm } from './form';
import { fillPages } from './pages';
import { fillSite } from './site';

const payload = await getPayload({ config });
if (await fillFees(payload)) console.log('First fee amounts loaded.');
if (await fillSite(payload)) console.log('First menus and texts of the site loaded.');
if (await fillPages(payload)) console.log('First pages loaded, as drafts.');
if (await fillForm(payload)) console.log('First questions of the application form loaded. The form is closed.');
process.exit(0);
