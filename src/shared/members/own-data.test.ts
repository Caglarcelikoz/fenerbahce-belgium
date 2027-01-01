import { expect, it, vi } from 'vitest';

vi.stubEnv('PORTAL_URL', 'http://portal.localhost');
vi.stubEnv('SITE_URL', 'http://localhost');
vi.stubEnv('PAYLOAD_SECRET', 'test');
const { OWN_FIELDS, readOwnData } = await import('./own-data');

const good: Record<string, string> = { phone: '0470 00 00 01', country: 'BE', address: 'Teststraat 1', postalCode: '3500', city: 'hasselt', province: 'BE22', language: 'nl' };
const read = (typed: Record<string, string>, present = 'BE') => readOwnData((name) => typed[name] ?? '', present, '2027-01-01');

it('takes contact data only, whatever else is sent along', () => {
  const { problems, data } = read({ ...good, firstName: 'Başka', birthDate: '1990-01-01', feeType: 'child', email: 'x@example.com', memberNumber: '1', cardCode: 'x' });
  expect(problems).toEqual({});
  expect(data).toEqual({ phone: '+32470000001', country: 'BE', address: 'Teststraat 1', postalCode: '3500', city: 'HASSELT', province: 'BE22', language: 'nl' });
  expect(Object.keys(data).sort()).toEqual(Object.keys(OWN_FIELDS).sort());
});

it('points out what is wrong', () => {
  expect(read({ ...good, phone: '12', postalCode: 'x', address: '' }).problems).toEqual({ phone: 'phone', postalCode: 'postal-code', address: 'required' });
  expect(read({ ...good, language: 'de' }).data).not.toHaveProperty('language');
});

it('keeps a country the form does not offer, but does not let anyone choose it', () => {
  const abroad = { ...good, country: 'AZ', postalCode: 'AZ1000', phone: '+994501234567' };
  expect(read(abroad, 'AZ').problems).toEqual({});
  expect(read(abroad, 'BE').problems).toEqual({ country: 'required' });
});
