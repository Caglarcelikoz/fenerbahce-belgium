/** So that "isil" finds "Işıl" and "ISIL". */
export const plain = (text: string) => text.toLocaleLowerCase('tr').replaceAll('ı', 'i').normalize('NFD').replace(/\p{M}/gu, '');

const words = (name: string) => plain(name).split(/[^\p{L}]+/u).filter(Boolean);

/** How many letters have to be added, removed or changed, or two neighbours swapped, to get from one word to the other. */
function mistakes(a: string, b: string) {
  const rows = [Array.from({ length: b.length + 1 }, (_, j) => j)];
  for (let i = 1; i <= a.length; i++) {
    rows[i] = [i];
    for (let j = 1; j <= b.length; j++) {
      rows[i][j] = Math.min(rows[i - 1][j] + 1, rows[i][j - 1] + 1, rows[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) rows[i][j] = Math.min(rows[i][j], rows[i - 2][j - 2] + 1);
    }
  }
  return rows[a.length][b.length];
}

/** First and last name at least, in any order. Someone may leave out a middle name. */
function fits(one: string, other: string, equal: (a: string, b: string) => boolean) {
  const [short, long] = [words(one), words(other)].sort((a, b) => a.length - b.length);
  const left = [...long];
  return short.length > 1 && short.every((word) => {
    const at = left.findIndex((candidate) => equal(word, candidate));
    return at >= 0 && left.splice(at, 1).length === 1;
  });
}

export const sameName = (one: string, other: string) => fits(one, other, (a, b) => a === b);

/** The same, or with a typing mistake in a word. */
export const similarName = (one: string, other: string) => sameName(one, other) || fits(one, other, (a, b) => a === b || (Math.min(a.length, b.length) > 3 && mistakes(a, b) <= (Math.min(a.length, b.length) > 7 ? 2 : 1)));
