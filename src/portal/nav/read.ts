import { cache } from 'react';
import { payloadClient, requireBoardUser, savedLevels } from '@/portal/session';
import { levelOf } from '@/shared/roles/roles';
import { openTo, type Waiting } from './places';

/** What the bar and the menu need to know about whoever is signed in. */
export const readMenu = cache(async () => {
  const [user, levels, payload] = await Promise.all([requireBoardUser(), savedLevels(), payloadClient()]);
  const sees = (area: Parameters<typeof levelOf>[1]) => levelOf(user, area, levels) !== 'none';
  const waiting: Waiting = {};
  if (sees('members')) {
    const [applications, messages] = await Promise.all([
      payload.count({ collection: 'applications', where: { state: { equals: 'open' } }, user, overrideAccess: false }),
      payload.count({ collection: 'sent-messages', where: { status: { equals: 'by-hand' } }, user, overrideAccess: false }),
    ]);
    Object.assign(waiting, { applications: applications.totalDocs, messages: messages.totalDocs });
  }
  if (sees('members') && sees('payments')) waiting.imported = (await payload.count({ collection: 'waiting-members', where: { state: { equals: 'waiting' } }, user, overrideAccess: false })).totalDocs;
  return { user, sections: openTo(sees), waiting };
});
