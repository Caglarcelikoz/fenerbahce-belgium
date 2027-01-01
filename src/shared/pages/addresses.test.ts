import { expect, it } from 'vitest';
import { freeAddress, oldAfter, pageAt, pageOfLink } from './addresses';

it('makes an address from a title, and never one that another page has or had', () => {
  expect(freeAddress('Yönetim Kurulu', [])).toBe('yonetim-kurulu');
  expect(freeAddress('!!!', [])).toBe('sayfa');
  expect(freeAddress('Tüzük', [{ address: 'tuzuk' }, { address: 'baska', oldAddresses: ['tuzuk-2'] }])).toBe('tuzuk-3');
});

it('remembers old addresses, and forgets one that is used again', () => {
  expect(oldAfter({ address: 'a', oldAddresses: ['x'] }, 'b')).toEqual(['x', 'a']);
  expect(oldAfter({ address: 'b', oldAddresses: ['x', 'a'] }, 'a')).toEqual(['x', 'b']);
  expect(oldAfter({}, 'a')).toEqual([]);
});

it('finds a page by its address of now first', () => {
  const pages = [{ id: 1, address: 'yeni', oldAddresses: ['eski', 'tuzuk'] }, { id: 2, address: 'tuzuk' }];
  expect(pageAt(pages, 'eski')?.id).toBe(1);
  expect(pageAt(pages, 'tuzuk')?.id).toBe(2);
  expect(pageAt(pages, 'yok')).toBeUndefined();
});

it('reads which page a link opens', () => {
  expect(pageOfLink('/sayfa/tuzuk#madde-4')).toBe('tuzuk');
  for (const other of ['/haberler', 'https://example.com/sayfa/tuzuk', '/sayfa/', null]) expect(pageOfLink(other)).toBeNull();
});
