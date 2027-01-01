// What the editor saves, and what may be read from it. Only what is listed here reaches the site, so text pasted
// from elsewhere can never bring its own colours, fonts or sizes along.

export type Node = { type: string; children?: Node[]; [name: string]: unknown };
export type RichText = { root: Node } | null | undefined;

export const nodesOf = (text: unknown): Node[] => (text as RichText)?.root?.children ?? [];

const BREAKS = new Set(['paragraph', 'heading', 'quote', 'listitem', 'linebreak']);

function read(nodes: Node[]): string {
  return nodes.map((node) => (node.type === 'text' ? String(node.text ?? '') : read(node.children ?? [])) + (BREAKS.has(node.type) ? ' ' : '')).join('');
}
/** Only the words, for a description or to see whether there are any. */
export const wordsOf = (text: unknown) => read(nodesOf(text)).replace(/\s+/g, ' ').trim();

/** The beginning of a text, cut between two words. */
export const beginning = (words: string, length = 155) => (words.length <= length ? words : `${words.slice(0, length).replace(/\s+\S*$/, '')}…`);

export const everyNode = (nodes: Node[]): Node[] => nodes.flatMap((node) => [node, ...everyNode(node.children ?? [])]);

/** The number of a video in any address YouTube gives out. Null for anything else. */
export function videoOf(link: unknown) {
  if (typeof link !== 'string' || !URL.canParse(link.trim())) return null;
  const { protocol, hostname, pathname, searchParams } = new URL(link.trim());
  const host = hostname.replace(/^(www|m)\./, '');
  const id = host === 'youtu.be' ? pathname.slice(1) : host === 'youtube.com' ? (pathname === '/watch' ? searchParams.get('v') : /^\/(?:shorts|embed|live)\/([^/]+)/.exec(pathname)?.[1]) : null;
  return protocol === 'https:' && id && /^[\w-]{11}$/.test(id) ? id : null;
}

/** One row per line. Columns are split by a tab, as copied from Excel, or by a |. */
export function tableOf(text: unknown) {
  const rows = (typeof text === 'string' ? text : '').split('\n').filter((line) => line.trim()).map((line) => line.replace(/^\s*\|(.*)\|\s*$/, '$1').split(/\t|\|/).map((cell) => cell.trim()));
  const columns = Math.max(0, ...rows.map((row) => row.length));
  return rows.map((row) => [...row, ...Array<string>(columns - row.length).fill('')]);
}
