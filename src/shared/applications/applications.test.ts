import { describe, expect, it } from 'vitest';
import { internationalPhone } from '@/shared/members/phone';
import { countriesIn, PROVINCES, PROVINCES_IN } from '@/shared/members/places';
import { ageOn, feeFor, type Question, readApplication } from './read';

const today = '2026-12-31';
const complete = {
  firstName: 'Deniz', lastName: 'Örnek', birthDate: '1990-05-01', gender: 'male', phone: '0470 00 00 00', email: 'Deniz@Example.com', country: 'BE', province: 'BE22', address: 'Örnek Sokak 1', occupation: 'öğrenci',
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
    expect(data).toMatchObject({ email: 'deniz@example.com', phone: '+32470000000', gender: 'male', province: 'BE22', city: null, references: [{ email: 'isil@example.com', phone: null }, { email: null, phone: '+905000000000' }] });
    expect(numbers).toEqual([{ kind: 'tc-number', number: '10000000146' }]);
  });

  it('needs every fixed field', () => {
    for (const name of ['firstName', 'lastName', 'birthDate', 'gender', 'phone', 'email', 'address', 'occupation', 'province', 'referenceName0', 'referenceContact1']) expect(problems({ [name]: '' }), name).toEqual({ [name]: 'required' });
    expect(problems({ gender: 'other' })).toEqual({ gender: 'required' });
    expect(problems({ bylaws: '', privacy: '' })).toEqual({ bylaws: 'tick', privacy: 'tick' });
  });

  it('asks a province in Belgium and a city elsewhere, and never keeps the other one', () => {
    expect(problems({ country: 'NL', province: 'BE22' })).toMatchObject({ city: 'required' });
    expect(read({ country: 'DE', city: 'Köln', phone: '0170 0000000' })).toMatchObject({ problems: {}, data: { province: null, city: 'Köln', phone: '+491700000000' } });
    expect(read({ city: 'Köln' }).data.city).toBeNull();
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
  expect(countriesIn('nl').map(({ label }) => label)).toEqual(['België', 'Nederland', 'Duitsland', 'Luxemburg', 'Frankrijk', 'Verenigd Koninkrijk', 'Turkije', 'Oostenrijk', 'Zwitserland', 'Denemarken', 'Noorwegen', 'Zweden']);
  for (const names of Object.values(PROVINCES_IN)) expect(Object.keys(names)).toEqual(Object.keys(PROVINCES));
});
