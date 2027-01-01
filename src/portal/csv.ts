type Cell = string | number | null | undefined;

/** Starts with a quote where Excel would otherwise read a formula. */
const cell = (value: Cell) => {
  const text = String(value ?? '');
  return `"${(/^[=+\-@\t\r]/.test(text) ? `'${text}` : text).replaceAll('"', '""')}"`;
};

/** Opens in Excel with the right letters and columns: a mark at the start, and semicolons as Belgium and Turkey use. */
export const csv = (lines: Cell[][]) => `\uFEFF${lines.map((line) => line.map(cell).join(';')).join('\r\n')}\r\n`;

export const csvAnswer = (name: string, lines: Cell[][]) =>
  new Response(csv(lines), { headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': `attachment; filename="${name}.csv"`, 'cache-control': 'no-store' } });
