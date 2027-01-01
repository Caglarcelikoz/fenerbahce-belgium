import { inAddress } from '@/shared/news/news';

/** What is needed to find a page: its address, and the ones it had before. */
export type Addressed = { address?: string | null; oldAddresses?: unknown };

export const oldOnes = ({ oldAddresses }: Addressed) => (Array.isArray(oldAddresses) ? oldAddresses.filter((old): old is string => typeof old === 'string') : []);
export const pagePath = (address: string) => `/sayfa/${address}`;
/** The address of the page a link points to. Null for a link to something else. */
export const pageOfLink = (link: string | null | undefined) => /^\/sayfa\/([^/?#]+)/.exec(link ?? '')?.[1] ?? null;

/** The page at this address. One that has it now goes before one that had it once. */
export const pageAt = <Page extends Addressed>(pages: Page[], address: string) => pages.find((page) => page.address === address) ?? pages.find((page) => oldOnes(page).includes(address));

/** A readable address that no other page has or had, so an old link never opens a different page. */
export function freeAddress(wish: string, others: Addressed[]) {
  const taken = new Set(others.flatMap((page) => [page.address, ...oldOnes(page)]));
  const first = inAddress(wish) || 'sayfa';
  for (let i = 1; ; i++) {
    const address = i === 1 ? first : `${first}-${i}`;
    if (!taken.has(address)) return address;
  }
}

/** The old addresses after a change. One that is used again is no longer old. */
export const oldAfter = (before: Addressed, address: string) => [...new Set([...oldOnes(before), before.address])].filter((old): old is string => !!old && old !== address);
