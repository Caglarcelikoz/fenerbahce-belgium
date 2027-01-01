import { expect, it } from 'vitest';
import { beginning, tableOf, videoOf, wordsOf } from './nodes';

it('knows the addresses of YouTube and nothing else', () => {
  for (const link of ['https://www.youtube.com/watch?v=abcdefghi_1&t=3', 'https://youtu.be/abcdefghi_1?si=x', 'https://m.youtube.com/shorts/abcdefghi_1', 'https://youtube.com/live/abcdefghi_1']) expect(videoOf(link), link).toBe('abcdefghi_1');
  for (const link of ['http://youtu.be/abcdefghi_1', 'https://youtube.com.example.com/watch?v=abcdefghi_1', 'https://youtu.be/"onload=', 'https://vimeo.com/1', '', null]) expect(videoOf(link), String(link)).toBeNull();
});

it('reads a table from Excel or with bars, and fills up short rows', () => {
  expect(tableOf('Takım\tPuan\nFenerbahçe\t80\n\nDiğer')).toEqual([['Takım', 'Puan'], ['Fenerbahçe', '80'], ['Diğer', '']]);
  expect(tableOf('| a | b |\nc | d')).toEqual([['a', 'b'], ['c', 'd']]);
  expect(tableOf(null)).toEqual([]);
});

it('reads only the words', () => {
  const text = (words: string) => ({ type: 'text', text: words });
  const body = { root: { type: 'root', children: [{ type: 'heading', children: [text('Büyük gece')] }, { type: 'paragraph', children: [text('Hep '), { type: 'link', children: [text('birlikte')] }] }, { type: 'block', fields: {} }] } };
  expect(wordsOf(body)).toBe('Büyük gece Hep birlikte');
  expect(wordsOf(null)).toBe('');
  expect(beginning('bir iki üç dört', 9)).toBe('bir iki…');
});
