import { expect, it } from 'vitest';
import { describe } from './details';

it('writes log details in Turkish', () => {
  expect(describe('board-member.payments:view>edit')).toBe('Yönetim kurulu, Aidat ve ödemeler: Görür → Değiştirir');
  expect(describe('name,role:administrator>content-editor', [{ name: 'name', label: 'Ad soyad' }])).toBe('Ad soyad; Rol: Yönetici → İçerik editörü');
  expect(describe('onbekend')).toBe('onbekend');
  expect(describe(null)).toBe('');
});
