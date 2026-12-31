import { describe, expect, it } from 'vitest';
import { AREA_NAMES, DEFAULT_LEVELS, levelOf, reaches, readLevels, ROLES } from './roles';

describe('levels per role', () => {
  it('has exactly three roles', () => expect(Object.keys(ROLES)).toEqual(['administrator', 'board-member', 'content-editor']));

  it.each(AREA_NAMES)('gives an administrator everything in %s, whatever is saved', (area) => {
    expect(levelOf({ role: 'administrator' }, area, readLevels({ administrator: { [area]: 'none' } }))).toBe('edit');
  });

  it.each(AREA_NAMES)('gives nothing in %s to someone blocked, without a role or not signed in', (area) => {
    for (const user of [{ role: 'administrator', blockedAt: '2026-12-30' }, { role: 'x' }, { role: null }, { role: 'constructor' }, null, undefined]) {
      expect(levelOf(user, area, DEFAULT_LEVELS)).toBe('none');
    }
  });

  it('keeps a content editor to content', () => {
    expect(AREA_NAMES.filter((area) => levelOf({ role: 'content-editor' }, area, DEFAULT_LEVELS) !== 'none')).toEqual(['content']);
  });
});

describe('readLevels', () => {
  it('uses the proposal until something is saved', () => {
    expect(readLevels(undefined)).toEqual(DEFAULT_LEVELS);
    expect(readLevels({ 'board-member': { payments: 'none' } })['board-member']).toEqual({ ...DEFAULT_LEVELS['board-member'], payments: 'none' });
  });

  it('never gives access on an unknown value, nor lets another role edit users or open identity documents', () => {
    expect(readLevels({ 'board-member': { identity: 'edit' } })['board-member'].identity).toBe('none');
    const levels = readLevels({ 'content-editor': { members: 'all', system: 'edit', content: null } })['content-editor'];
    expect(levels).toMatchObject({ members: 'none', system: 'none', content: 'none' });
  });
});

it('compares levels', () => {
  expect([reaches('none', 'view'), reaches('view', 'view'), reaches('view', 'edit'), reaches('edit', 'view')]).toEqual([false, true, false, true]);
});
