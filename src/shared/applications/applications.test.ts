import { describe, expect, it } from 'vitest';
import { internationalPhone } from '@/shared/members/phone';
import { addressText, cityName, countriesIn, postalCode, PROVINCES, PROVINCES_IN, provinceOf } from '@/shared/members/places';
import { readMissing } from './missing';
import { ageOn, feeFor, readApplication } from './read';
import type { Question } from '@/shared/questions/questions';

const today = '2026-12-31';
const complete = {
  firstName: 'Deniz', lastName: 'Örnek', birthDate: '1990-05-01', gender: 'male', phone: '0470 00 00 00', email: 'Deniz@Example.com', country: 'BE', province: 'BE22', address: 'Örnek Sokak 1', postalCode: '3500', city: 'Hasselt', occupation: 'öğrenci',
  referenceName0: 'Işıl Deneme', referenceContact0: 'isil@example.com', referenceName1: 'Tolga Eski', referenceContact1: '+90 500 000 00 00', 'tc-number': '10000000146', bylaws: 'on', privacy: 'on',
};
const read = (changes: Record<string, string> = {}, questions: Question[] = []) => {
  const values: Record<string, string> = { ...complete, ...changes };
  return readApplication((name) => values[name] ?? '', questions, today);
};
const problems = (changes: Record<string, string>, questions?: Question[]) => read(changes, questions).problems;

describe('an application', () => {
  it('is accepted when it is complete, and tidied up', () => {
    const { problems: none, data, numbers } = read();
    expect(none).toEqual({});
    expect(data).toMatchObject({ email: 'deniz@example.com', phone: '+32470000000', gender: 'male', province: 'BE22', postalCode: '3500', city: 'HASSELT', references: [{ email: 'isil@example.com', phone: null }, { email: null, phone: '+905000000000' }] });
    expect(numbers).toEqual([{ kind: 'tc-number', number: '10000000146' }]);
  });

  it('needs every fixed field', () => {
    for (const name of ['firstName', 'lastName', 'birthDate', 'gender', 'phone', 'email', 'address', 'postalCode', 'city', 'occupation', 'province', 'referenceName0', 'referenceContact1']) expect(problems({ [name]: '' }), name).toEqual({ [name]: 'required' });
    expect(problems({ gender: 'other' })).toEqual({ gender: 'required' });
    expect(problems({ bylaws: '', privacy: '' })).toEqual({ bylaws: 'tick', privacy: 'tick' });
  });

  it('asks a province in Belgium only, and a postcode that fits the country', () => {
    expect(read({ country: 'DE', postalCode: '50667', city: 'Köln', phone: '0170 0000000' })).toMatchObject({ problems: {}, data: { province: null, postalCode: '50667', city: 'KÖLN', phone: '+491700000000' } });
    expect(problems({ postalCode: '50667' })).toEqual({ postalCode: 'postal-code' });
    expect(problems({ country: 'NL' })).toMatchObject({ postalCode: 'postal-code' });
    expect(problems({ province: 'BE99' })).toEqual({ province: 'required' });
    for (const country of ['XX', 'JP']) expect(problems({ country, city: 'x' })).toMatchObject({ country: 'required' });
  });

  it('is for adults', () => {
    expect(problems({ birthDate: '2008-12-31' })).toEqual({});
    expect(problems({ birthDate: '2009-01-01' })).toEqual({ birthDate: 'age' });
    for (const wrong of ['1990-02-30', '2027-01-01', '1890-01-01', 'x']) expect(problems({ birthDate: wrong }), wrong).toEqual({ birthDate: 'date' });
    expect(ageOn('2008-02-29', '2026-02-28')).toBe(17);
  });

  it('needs one of the two numbers, and what is filled in must be right', () => {
    expect(problems({ 'tc-number': '' })).toEqual({ 'belgian-number': 'one-number' });
    expect(problems({ 'tc-number': '10000000147' })).toEqual({ 'tc-number': 'number' });
    expect(problems({ 'belgian-number': '123' })).toEqual({ 'belgian-number': 'number' });
  });

  it('needs two different references who are not the applicant', () => {
    expect(problems({ referenceContact1: 'ISIL@example.com' })).toEqual({ referenceContact1: 'same' });
    expect(problems({ referenceContact0: 'deniz@example.com' })).toEqual({ referenceContact0: 'self' });
    expect(problems({ referenceContact0: '+32 470 00 00 00' })).toEqual({ referenceContact0: 'self' });
    expect(problems({ referenceContact0: 'bilmiyorum' })).toEqual({ referenceContact0: 'contact' });
  });

  it('keeps answers to the questions of the board, and refuses a choice that does not exist', () => {
    const asked: Question[] = [{ id: 'a', kind: 'choice', required: true, choices: ['x', 'y'] }, { id: 'b', kind: 'yes-no', required: false, choices: [] }, { id: 'c', kind: 'text', required: false, choices: [] }];
    expect(problems({}, asked)).toEqual({ 'question-a': 'required' });
    expect(problems({ 'question-a': 'z' }, asked)).toEqual({ 'question-a': 'required' });
    expect(read({ 'question-a': 'y', 'question-b': 'maybe', 'question-c': 'Lise', 'question-d': 'x' }, asked).answers).toEqual([{ id: 'a', answer: 'y' }, { id: 'c', answer: 'Lise' }]);
  });
});

it('writes phone numbers with their country', () => {
  const good = { '0470/12.34.56': 'BE', '+32 (0)470 12 34 56': 'NL', '0032470123456': 'TR', '011 12 34 56': 'BE', '0532 000 00 00': 'TR', '621 000 000': 'LU' };
  expect(Object.entries(good).map(([typed, country]) => internationalPhone(typed, country))).toEqual(['+32470123456', '+32470123456', '+32470123456', '+3211123456', '+905320000000', '+352621000000']);
  expect([internationalPhone('20 00 00 00', 'DK'), internationalPhone('0660 0000000', 'AT')]).toEqual(['+4520000000', '+436600000000']);
  for (const [typed, country] of [['470123456', 'BE'], ['0470', 'BE'], ['05550000000', 'US'], ['yok', 'BE'], ['', 'BE'], ['+0470123456', 'BE']]) expect(internationalPhone(typed, country), typed).toBeNull();
});

it('gives the lowest fee that fits', () => {
  const fees = { standard: 80, women: 50, youth: 40 };
  expect(feeFor(fees, { age: 40, gender: '' })).toEqual({ type: 'standard', amount: 80 });
  expect(feeFor(fees, { age: 40, gender: 'female' })).toEqual({ type: 'women', amount: 50 });
  expect(feeFor(fees, { age: 25, gender: 'female' })).toEqual({ type: 'youth', amount: 40 });
  expect(feeFor(fees, { age: 26, gender: 'male' })).toEqual({ type: 'standard', amount: 80 });
  expect(feeFor({ standard: 80, women: null, youth: null }, { age: 20, gender: 'female' })?.amount).toBe(80);
  expect(feeFor({ standard: null, women: null, youth: null }, { age: 20, gender: '' })).toBeNull();
});

it('names countries and provinces in every language', () => {
  expect(countriesIn('nl').map(([, label]) => label)).toEqual(['België', 'Nederland', 'Duitsland', 'Luxemburg', 'Frankrijk', 'Verenigd Koninkrijk', 'Turkije', 'Oostenrijk', 'Zwitserland', 'Denemarken', 'Noorwegen', 'Zweden']);
  for (const names of Object.values(PROVINCES_IN)) expect(Object.keys(names)).toEqual(Object.keys(PROVINCES));
});

it('writes postcodes and cities in one way', () => {
  expect([postalCode(' b-3500 ', 'BE'), postalCode('3011ab', 'NL'), postalCode('sw1a 1aa', 'GB'), postalCode('34000', 'TR')]).toEqual(['3500', '3011 AB', 'SW1A 1AA', '34000']);
  for (const [typed, country] of [['0999', 'BE'], ['35000', 'BE'], ['yok', 'BE'], ['3011', 'NL'], ['yok', 'DE'], ['', 'DE']]) expect(postalCode(typed, country), typed).toBeNull();
  expect([cityName('  sint-truiden ', 'BE'), cityName('Liège', 'BE'), cityName('GENT', 'BE'), cityName('DİEST', 'BE'), cityName('izmir', 'TR'), cityName('Diyarbakır', 'TR')]).toEqual(['SINT-TRUIDEN', 'LIÈGE', 'GENT', 'DIEST', 'İZMİR', 'DİYARBAKIR']);
  expect(addressText({ address: 'Örnek Sokak 1', postalCode: '3500', city: 'HASSELT' })).toBe('Örnek Sokak 1, 3500 HASSELT');
  expect(addressText({ city: 'GENT' })).toBe('GENT');
});

it('knows the province of a Belgian postcode', () => {
  const towns = { 1000: 'BE10', 1210: 'BE10', 1300: 'BE31', 1800: 'BE24', 2000: 'BE21', 3000: 'BE24', 3500: 'BE22', 3960: 'BE22', 4000: 'BE33', 5000: 'BE35', 6000: 'BE32', 6700: 'BE34', 7000: 'BE32', 8000: 'BE25', 9000: 'BE23' };
  for (const [code, province] of Object.entries(towns)) expect(provinceOf(code), code).toBe(province);
  expect(provinceOf('350')).toBeNull();
});

describe('completing an application', () => {
  const known = { country: 'BE', firstName: 'Deniz', birthDate: '1990-04-30T22:00:00.000Z', email: 'deniz@example.com' };
  const fill = (values: Record<string, string>, asked: Parameters<typeof readMissing>[1]) => readMissing((name) => values[name] ?? '', asked, known, today);

  it('checks and gives only what was asked', () => {
    expect(fill({ phone: '0470 00 00 00', email: 'baska@example.com', firstName: 'Başka' }, ['phone'])).toEqual({ problems: {}, data: { phone: '+32470000000' }, numbers: [] });
    expect(fill({}, ['phone', 'number']).problems).toEqual({ phone: 'required', 'belgian-number': 'one-number' });
    expect(fill({ 'tc-number': '10000000146' }, ['number'])).toEqual({ problems: {}, data: {}, numbers: [{ kind: 'tc-number', number: '10000000146' }] });
  });

  it('keeps the rules of the form', () => {
    expect(fill({ birthDate: '2015-01-01' }, ['birthDate']).problems).toEqual({ birthDate: 'age' });
    expect(fill({ country: 'NL', address: 'Straat 1', postalCode: '3011 AA', city: 'Rotterdam' }, ['address'])).toMatchObject({ problems: {}, data: { country: 'NL', province: null, city: 'ROTTERDAM' } });
    expect(fill({ country: 'BE', address: 'Straat 1', postalCode: '3500', city: 'Hasselt' }, ['address']).problems).toEqual({ province: 'required' });
  });
});
