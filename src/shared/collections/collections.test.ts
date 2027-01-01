import type { Field } from 'payload';
import { expect, it, vi } from 'vitest';
import { AREA_NAMES } from '@/shared/roles/roles';

vi.stubEnv('PORTAL_URL', 'http://portal.localhost');
const { collections, globals } = await import('.');

const closed = ['sign-in-codes', 'remembered-browsers', 'activation-links', 'member-codes', 'member-sessions', 'private-files']; // nobody reads these, through no role

it.each([...collections, ...globals].filter(({ slug }) => !closed.includes(slug)))('$slug belongs to an area', ({ custom, access }) => {
  expect(AREA_NAMES).toContain(custom?.area);
  expect(access?.read).toBeTypeOf('function');
  expect(access?.update).toBeTypeOf('function');
});

it.each(globals.filter(({ slug }) => slug !== 'role-levels'))('changes in $slug are logged', ({ hooks }) => {
  expect(hooks?.afterChange?.some(({ name }) => name === 'afterGlobalChange')).toBe(true);
});

it.each(collections.filter(({ slug }) => !['board-users', 'log-entries', ...closed].includes(slug)))('changes in $slug are logged', ({ hooks }) => {
  expect(hooks?.afterChange?.length).toBeGreaterThan(0);
  expect(hooks?.afterDelete?.length).toBeGreaterThan(0);
});

// Postgres passes at most 100 values to one function, and Payload reads all translated fields of a page with one.
it.each([...collections, ...globals])('$slug has few enough translated fields to be read', ({ fields }) => {
  const translated = (list: Field[]): number => list.reduce((total, field) => total + ('localized' in field && field.localized ? 1 : 'fields' in field && field.type !== 'array' ? translated(field.fields) : field.type === 'tabs' ? field.tabs.reduce((sum, tab) => sum + translated(tab.fields), 0) : 0), 0);
  expect(translated(fields)).toBeLessThan(95);
});
