import { describe, expect, it, vi } from 'vitest';
import { eventPath, fits, freePlaces, mayCancel, readRegistration } from './events';

vi.stubEnv('PAYLOAD_SECRET', 'only-for-tests');
const { registrationOf, registrationPath } = await import('./link');

describe('places', () => {
  it('fills up to the limit and not further', () => {
    expect(freePlaces({ capacity: 10, taken: 8, waiting: 0 })).toBe(2);
    expect(fits({ capacity: 10, taken: 8, waiting: 0 }, 2)).toBe(true);
    expect(fits({ capacity: 10, taken: 8, waiting: 0 }, 3)).toBe(false);
    expect(freePlaces({ capacity: 5, taken: 8, waiting: 0 })).toBe(0); // the board lowered the limit
  });
  it('has no limit without a number', () => {
    expect(freePlaces({ capacity: null, taken: 500, waiting: 0 })).toBeNull();
    expect(fits({ capacity: null, taken: 500, waiting: 0 }, 10)).toBe(true);
  });
  it('lets nobody pass the people who wait', () => {
    expect(freePlaces({ capacity: 10, taken: 5, waiting: 1 })).toBe(0);
    expect(fits({ capacity: 10, taken: 5, waiting: 1 }, 1)).toBe(false);
  });
});

it('can be cancelled until the moment the event says, or else until it starts', () => {
  const startsAt = '2027-05-01T18:00:00.000Z';
  const at = (moment: string, cancelUntil?: string) => mayCancel({ startsAt, cancelUntil }, Date.parse(moment));
  expect(at('2027-05-01T17:59:00Z')).toBe(true);
  expect(at('2027-05-01T18:00:00Z')).toBe(false);
  expect(at('2027-04-20T12:00:00Z', '2027-04-21T12:00:00Z')).toBe(true);
  expect(at('2027-04-22T12:00:00Z', '2027-04-21T12:00:00Z')).toBe(false);
});

it('makes an address people can read', () => {
  expect(eventPath(7, '20. yıl galası')).toBe('/etkinlik/7-20-yil-galasi');
  expect(eventPath(7, '!')).toBe('/etkinlik/7');
});

describe('the form', () => {
  const question = { id: 'a1', kind: 'text' as const, required: true, choices: [] };
  const read = (typed: Record<string, string>, guest = true) => readRegistration((name) => typed[name] ?? '', { questions: [], perPerson: 4, guest });
  it('asks a guest for a name and an address, a member for nothing', () => {
    expect(read({}).problems).toEqual({ name: 'required', email: 'required' });
    expect(read({ name: 'Deniz', email: 'nope' }).problems).toEqual({ email: 'email' });
    expect(read({ name: 'Deniz', email: 'Deniz@Example.com', places: '4' })).toMatchObject({ problems: {}, email: 'deniz@example.com', places: 4 });
    expect(read({}, false)).toMatchObject({ problems: {}, places: 1 });
  });
  it('takes no other number of people than the list offers', () => {
    for (const places of ['5', '-1', '1.5', 'x']) expect(read({ places }, false).problems, places).toEqual({ places: 'required' });
  });
  it('needs an answer to a question that is required', () => {
    expect(Object.values(readRegistration(() => '', { questions: [question], perPerson: 1, guest: false }).problems)).toEqual(['required']);
  });
});

describe('the secret link', () => {
  it('opens only its own registration', () => {
    const code = (id: number) => registrationPath(id, 'nl').split('/').at(-1)!;
    expect(registrationPath(12, 'nl')).toMatch(/^\/nl\/kayit\/12-[\w-]{22}$/);
    expect(registrationOf(code(12))).toBe(12);
    expect(registrationOf(code(12).replace(/^12/, '13'))).toBeNull();
    for (const wrong of ['12', '', '12-', `${code(12)}x`]) expect(registrationOf(wrong)).toBeNull();
  });
});
