import { describe, expect, it } from 'vitest';
import { endOfPeriod, nextPeriod, storedDay, validUntilFor2026 } from './periods';
import { dayInBelgium } from './status';

describe('a Membership Period', () => {
  it.each([
    ['2026-03-15', '2027-03-14'],
    ['2026-01-01', '2026-12-31'],
    ['2026-03-01', '2027-02-28'],
    ['2027-03-01', '2028-02-29'], // the last day falls in a leap year
    ['2028-02-29', '2029-02-28'], // 29 February does not come back a year later
    ['2028-02-28', '2029-02-27'],
  ])('from %s runs up to and including %s', (start, end) => expect(endOfPeriod(start)).toBe(end));

  it('starts on the day of the first payment', () => expect(nextPeriod('2026-03-15')).toEqual({ startsOn: '2026-03-15', endsOn: '2027-03-14' }));

  it('follows on when renewed early, also on the last day', () => {
    const next = { startsOn: '2027-03-15', endsOn: '2028-03-14' };
    expect(nextPeriod('2027-01-10', '2027-03-14')).toEqual(next);
    expect(nextPeriod('2027-03-14', '2027-03-14')).toEqual(next);
  });

  it('starts on the day of payment when renewed late, from the first day after', () => {
    expect(nextPeriod('2027-03-15', '2027-03-14')).toEqual({ startsOn: '2027-03-15', endsOn: '2028-03-14' });
    expect(nextPeriod('2027-06-01', '2027-03-14')).toEqual({ startsOn: '2027-06-01', endsOn: '2028-05-31' });
  });

  it('keeps whoever paid for 2026 until the end of that year, or twelve months from the payment', () => {
    expect(validUntilFor2026()).toBe('2026-12-31');
    expect(validUntilFor2026('2025-11-20')).toBe('2026-12-31');
    expect(validUntilFor2026('2026-01-01')).toBe('2026-12-31');
    expect(validUntilFor2026('2026-05-10')).toBe('2027-05-09');
  });

  it('stores a day so that it is the same day in Belgium', () => {
    for (const day of ['2026-07-01', '2026-12-31', '2026-03-29', '2026-10-25']) expect(dayInBelgium(storedDay(day))).toBe(day);
  });
});
