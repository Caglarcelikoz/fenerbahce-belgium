import { expect, it } from 'vitest';
import { csv } from '@/portal/csv';
import { type Registration, table } from './list';

const row = (more: Partial<Registration>): Registration => ({ id: 3, event: 1, name: 'Deniz Örnek', email: 'deniz@example.com', language: 'tr', places: 2, state: 'registered', amount: 0, code: 'x', number: null, createdAt: '2027-01-02T12:00:00.000Z', updatedAt: '2027-01-02T12:00:00.000Z', ...more });

it('gives every question its own column, also one that was removed later', () => {
  const [head, first, second] = table([row({ answers: [{ question: 'Yemek', answer: 'Et' }] }), row({ number: 12, answers: [{ question: 'Alerji', answer: 'Yok' }] })]);
  expect(head).toEqual(['Ad soyad', 'Üye no', 'Kişi sayısı', 'Durum', 'E-posta', 'Kayıt zamanı', 'Yemek', 'Alerji']);
  expect(first.slice(-2)).toEqual(['Et', undefined]);
  expect(second.slice(-2)).toEqual([undefined, 'Yok']);
});
it('has columns for money only when the event costs something', () => {
  expect(table([row({ amount: 25.5 })])[1]).toContain('25,5');
  expect(table([row({})])[0]).not.toContain('Ödendi');
});
it('never lets a name or an answer become a formula', () => {
  expect(csv([['=1+1', 'a"b', null]])).toBe('\uFEFF"\'=1+1";"a""b";""\r\n');
});
