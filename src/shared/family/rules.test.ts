import { describe, expect, it } from 'vitest';
import { adultFrom, isMinor, numberIn, pairOf } from './rules';

const person = (id: number, birthDate: string | null, more = {}) => ({ id, birthDate: birthDate && `${birthDate}T12:00:00.000Z`, feeType: 'standard' as const, deactivatedOn: null, ...more });
const day = '2027-01-02';

it('a child is a child until the day before the 18th birthday', () => {
  expect(adultFrom('2009-01-03T12:00:00.000Z')).toBe('2027-01-03');
  expect(isMinor(person(1, '2009-01-03'), day)).toBe(true);
  expect(isMinor(person(1, '2009-01-02'), day)).toBe(false);
  expect(isMinor(person(1, null), day)).toBe(false);
  expect(isMinor(person(1, '2008-02-29'), '2026-02-28')).toBe(true);
  expect(isMinor(person(1, '2008-02-29'), '2026-03-01')).toBe(false);
});

describe('linking by the board', () => {
  const [parent, other, child] = [person(1, '1980-01-01'), person(2, null), person(3, '2015-05-05', { feeType: 'child' })];
  it('puts the parent first, from either side', () => {
    expect(pairOf(parent, child, day)).toEqual({ kind: 'child', member: 1, relative: 3 });
    expect(pairOf(child, parent, day)).toEqual({ kind: 'child', member: 1, relative: 3 });
    expect(pairOf(parent, other, day)).toEqual({ kind: 'adult', member: 1, relative: 2 });
  });
  it('refuses what makes no sense', () => {
    expect(pairOf(parent, parent, day)).toEqual({ refused: 'self' });
    expect(pairOf(parent, { ...other, deactivatedOn: '2026-01-01' }, day)).toEqual({ refused: 'removed' });
    expect(pairOf(parent, { ...child, birthDate: null }, day)).toEqual({ refused: 'no-birth-date' });
    expect(pairOf(child, { ...child, id: 4 }, day)).toEqual({ refused: 'children' });
  });
});

it.each([['BFBD12', 12], ['bfbd 012', 12], ['12', 12], ['0', null], ['12a', null], ['', null], ['99999999', null]])('reads the number in "%s"', (typed, number) => {
  expect(numberIn(typed)).toBe(number);
});
