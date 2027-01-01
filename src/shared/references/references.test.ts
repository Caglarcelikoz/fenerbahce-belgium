import { describe, expect, it } from 'vitest';
import { sameName, similarName } from '@/shared/members/names';
import { match, type Person } from './match';

const now = Date.now();
const day = (days: number) => new Date(now + days * 86_400_000).toISOString();
const member = (id: number, name: string, changes: Partial<Person> = {}): Person => {
  const [firstName, ...rest] = name.split(' ');
  return { id, firstName, lastName: rest.join(' '), feeType: 'standard', validUntil: day(100), ...changes };
};
const applicant = { firstName: 'Deniz', lastName: 'Başvuran', email: 'deniz@example.com', phone: '+32470000009', birthDate: '1990-05-01T12:00:00.000Z' };
const find = (typed: Parameters<typeof match>[0], members: Person[], others = {}) => {
  const { sure, candidates, why } = match(typed, members, { applicant, ...others });
  return sure ? sure.id : [why, ...candidates.map(({ id }) => id)];
};

describe('names', () => {
  it.each([['IŞIL DENEME', 'Işıl Deneme'], ['isil deneme', 'Işıl Deneme'], ['Cagri Gunes', 'Çağrı Güneş'], ['OZTURK Ilknur', 'İlknur Öztürk'], ['Mehmet Örnek', 'Mehmet Ali Örnek']])('%s is %s', (one, other) => expect(sameName(one, other)).toBe(true));
  it.each([['Mehmet', 'Mehmet Örnek'], ['Ali Ali', 'Ali Örnek'], ['Ahmet Örnek', 'Mehmet Örnek']])('%s is not %s', (one, other) => expect(similarName(one, other)).toBe(false));
  it('allows a typing mistake, but not in a short word', () => {
    expect(similarName('Mehmte Örnk', 'Mehmet Örnek')).toBe(true);
    expect(sameName('Mehmte Örnek', 'Mehmet Örnek')).toBe(false);
    expect(similarName('Can Örnek', 'Cem Örnek')).toBe(false);
  });
});

describe('a reference', () => {
  const isil = member(1, 'Işıl Deneme', { email: 'Isil@Example.com', phone: '0470 11 11 11' });

  it('is linked with the same email or phone, however it is written, and the same name', () => {
    expect(find({ name: 'isil deneme', email: 'isil@example.com' }, [isil])).toBe(1);
    expect(find({ name: 'Deneme Işıl', phone: '+32470111111' }, [isil])).toBe(1);
    expect(find({ name: 'Işıl Deneme', phone: '+31612345678' }, [member(2, 'Işıl Deneme', { phone: '06 12345678', country: 'NL' })])).toBe(2);
  });

  it('is chosen by the board when the name or the contact differs', () => {
    expect(find({ name: 'Başka Biri', email: 'isil@example.com' }, [isil])).toEqual(['choose', 1]);
    expect(find({ name: 'Işıl Deneme', email: 'yanlis@example.com' }, [isil])).toEqual(['choose', 1]);
    expect(find({ name: 'Işıl Denme', phone: '+32470111111' }, [isil])).toEqual(['choose', 1]);
  });

  it('tells two members with the same name apart by their contact, or leaves it to the board', () => {
    const other = member(2, 'Işıl Deneme', { email: 'iki@example.com', phone: '0470 11 11 11' });
    expect(find({ name: 'Işıl Deneme', email: 'iki@example.com' }, [isil, other])).toBe(2);
    expect(find({ name: 'Işıl Deneme', phone: '+32470111111' }, [isil, other])).toEqual(['choose', 1, 2]);
    expect(find({ name: 'Işıl Deneme', email: 'yok@example.com' }, [isil, other])).toEqual(['choose', 1, 2]);
  });

  it('has to be an active member who is no child', () => {
    const typed = { name: 'Işıl Deneme', email: 'isil@example.com' };
    for (const changes of [{ validUntil: day(-2) }, { validUntil: null }, { deactivatedOn: day(-1) }]) expect(find(typed, [{ ...isil, ...changes }])).toEqual(['not-active']);
    expect(find(typed, [{ ...isil, feeType: 'child' }])).toEqual(['nobody']);
    expect(find(typed, [])).toEqual(['nobody']);
  });

  it('is someone else than the applicant and the other reference', () => {
    const typed = { name: 'Işıl Deneme', email: 'isil@example.com' };
    expect(find(typed, [isil], { taken: 1 })).toEqual(['same']);
    expect(find({ name: 'Deniz Başvuran', phone: '+32470222222' }, [member(3, 'Deniz Başvuran', { email: 'deniz@example.com', phone: '0470 22 22 22' })])).toEqual(['self']);
    expect(find({ name: 'Deniz Başvuran', phone: '+32470222222' }, [member(3, 'Deniz Başvuran', { birthDate: '1990-05-01T12:00:00.000Z', phone: '0470 22 22 22' })])).toEqual(['self']);
    expect(find({ name: 'Deniz Başvuran', phone: '+32470222222' }, [member(3, 'Deniz Başvuran', { birthDate: '1960-05-01T12:00:00.000Z', phone: '0470 22 22 22' })])).toBe(3); // a namesake
  });

  it('is not asked again by itself after the board looked for another one', () => {
    expect(find({ name: 'Işıl Deneme', email: 'isil@example.com' }, [isil], { earlier: [1] })).toEqual(['choose', 1]);
  });
});
