import type { Access, CollectionConfig, PayloadRequest } from 'payload';
import { type Area, type Level, levelOf, reaches, readLevels, type RoleLevels } from './roles/roles';

declare module 'payload' {
  interface RequestContext {
    /** The saved levels, read once per request. */
    roleLevels?: Promise<RoleLevels>;
  }
}

export function levelFor(req: PayloadRequest, area: Area): Promise<Level> {
  if (req.user?.collection !== 'board-users') return Promise.resolve('none');
  const { user } = req;
  req.context.roleLevels ??= req.payload.findGlobal({ slug: 'role-levels', depth: 0 }).then(({ levels }) => readLevels(levels));
  return req.context.roleLevels.then((levels) => levelOf(user, area, levels));
}

export const may = (area: Area, needed: 'view' | 'edit'): Access => async ({ req }) => reaches(await levelFor(req, area), needed);
export const nobody = () => false;

/** Every collection says which area it belongs to. A test fails for one that does not. */
export const inArea = (area: Area): Pick<CollectionConfig, 'access' | 'custom'> => ({
  custom: { area },
  access: { create: may(area, 'edit'), read: may(area, 'view'), update: may(area, 'edit'), delete: may(area, 'edit') },
});
