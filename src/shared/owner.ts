import type { Where } from 'payload';

/** Whose photo, identity document or number it is: a member, or someone who applied and is not a member yet. */
export type Owner = { member: number } | { application: number };

export const recordOf = (owner: Owner) =>
  'member' in owner ? ({ collection: 'members', record: String(owner.member) } as const) : ({ collection: 'applications', record: String(owner.application) } as const);

export const belongsTo = (owner: Owner): Where => ('member' in owner ? { member: { equals: owner.member } } : { application: { equals: owner.application } });
