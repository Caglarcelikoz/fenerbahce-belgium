import { describe, expect, it } from 'vitest';
import { contributionTotals, readContribution } from './contributions';

const good = { sponsor: '3', year: '2027', amount: '500,50', state: 'paid', paidOn: '2027-01-02', agreed: 'Logo' };
const read = (change: Partial<typeof good> = {}) => readContribution((name) => ({ ...good, ...change })[name as keyof typeof good] ?? '', '2027-01-05');

describe('what a sponsor gives', () => {
  it('reads the form', () => expect(read()).toEqual({ problems: {}, data: { sponsor: 3, year: 2027, amount: 500.5, state: 'paid', paidOn: '2027-01-02', agreed: 'Logo' } }));
  it('keeps no day of payment for a promise', () => expect(read({ state: 'pledged' }).data.paidOn).toBeNull());
  it.each([[{ sponsor: '' }, 'sponsor'], [{ year: '27' }, 'year'], [{ amount: '1.000' }, 'amount'], [{ amount: '0' }, 'amount'], [{ state: 'given' }, 'state'], [{ paidOn: '' }, 'paidOn'], [{ paidOn: '2027-02-30' }, 'paidOn'], [{ paidOn: '2027-01-06' }, 'paidOn']])('refuses %o', (change, name) => {
    expect(Object.keys(read(change).problems)).toEqual([name]);
  });
  it('adds up per year, without what was cancelled', () => {
    const rows = [{ year: 2026, amount: 300, state: 'paid' }, { year: 2027, amount: 0.1, state: 'paid' }, { year: 2027, amount: 0.2, state: 'pledged' }, { year: 2027, amount: 50, state: 'cancelled' }] as const;
    expect(contributionTotals([...rows])).toEqual([{ year: 2027, pledged: 0.3, paid: 0.1, open: 0.2, cancelled: 50 }, { year: 2026, pledged: 300, paid: 300, open: 0, cancelled: 0 }]);
  });
});
