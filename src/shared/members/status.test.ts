import { describe, expect, it } from 'vitest';
import { memberStatus } from './status';

const validUntil = '2027-03-14T12:00:00.000Z';

describe('memberStatus', () => {
  it('awaits payment without a period', () => expect(memberStatus({}, new Date('2026-12-30T12:00:00Z'))).toBe('awaiting-payment'));

  it('is active until midnight in Belgium on the last day', () => {
    expect(memberStatus({ validUntil }, new Date('2027-03-14T22:59:59Z'))).toBe('active');
    expect(memberStatus({ validUntil }, new Date('2027-03-14T23:00:00Z'))).toBe('lapsed');
  });

  it('is deactivated whatever the period says', () =>
    expect(memberStatus({ validUntil, deactivatedOn: '2026-12-01T12:00:00Z' }, new Date('2026-12-30T12:00:00Z'))).toBe('deactivated'));

  it('is active for an exempt child, until the board removes it', () => {
    expect(memberStatus({ feeType: 'child' })).toBe('active');
    expect(memberStatus({ feeType: 'child', deactivatedOn: '2026-12-01T12:00:00Z' })).toBe('deactivated');
  });
});
