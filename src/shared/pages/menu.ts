import { APIError, type Payload, type PayloadRequest } from 'payload';
import { type Language, LANGUAGE_CODES, MAIN, type Translated } from '@/shared/languages/languages';
import { type Addressed, oldOnes, pageOfLink, pagePath } from './addresses';

// A page can be put in a menu from its own screen. The menus themselves stay the only place where that is kept.

export const MENUS = { header: 'Üst menü', footer: 'Alt menü' } as const;
export type MenuName = keyof typeof MENUS;
const NAMES = Object.keys(MENUS) as MenuName[];
const MOST = 10;

type Row = { id?: string | null; link: string; label?: string | null; visible?: boolean | null };
type Rows = Record<MenuName, Row[]>;
const rowsOf = (menus: Partial<Record<MenuName, Row[] | null>>): Rows => ({ header: menus.header ?? [], footer: menus.footer ?? [] });
// Never with the request itself: that would change the language in which the page is being saved.
const read = async (payload: Payload, locale: Language) => rowsOf((await payload.findGlobal({ slug: 'menus', locale, depth: 0 })) as never);

const opens = (page: Addressed) => {
  const addresses = [page.address, ...oldOnes(page)];
  return ({ link }: Row) => addresses.includes(pageOfLink(link));
};

/** The menu in which visitors see this page. */
export async function menuOf(payload: Payload, page: Addressed): Promise<MenuName | 'none'> {
  const rows = await read(payload, MAIN);
  return NAMES.find((name) => rows[name].some((row) => row.visible && opens(page)(row))) ?? 'none';
}

/** Puts the page in this menu and takes it out of the other. Without a wish the menu stays as it is, but follows a new address. */
export async function putInMenu(req: PayloadRequest, page: Addressed & { address: string; titles: Translated }, wish?: MenuName | 'none') {
  const { payload, user } = req;
  const isPage = opens(page);
  const before = await read(payload, MAIN);
  const link = pagePath(page.address);
  const after = { ...before };
  for (const name of NAMES) {
    const there = before[name].some(isPage);
    if (wish && wish !== name) after[name] = before[name].filter((row) => !isPage(row));
    else if (there) after[name] = before[name].map((row) => (isPage(row) ? { ...row, link: row.link.replace(/^\/sayfa\/[^/?#]+/, link), visible: wish === name || row.visible } : row));
    else if (wish === name) {
      if (before[name].length >= MOST) throw new APIError(`${MENUS[name]} dolu: en fazla ${MOST} bağlantı olabilir. Önce Menüler sayfasından birini çıkar.`, 400, null, true);
      after[name] = [...before[name], { link, label: page.titles?.[MAIN] || page.address, visible: true }];
    }
  }
  if (JSON.stringify(before) !== JSON.stringify(after)) await payload.updateGlobal({ slug: 'menus', locale: MAIN, data: after as never, user });

  // A translation made later gives the link its name in that language.
  for (const locale of LANGUAGE_CODES.filter((code) => code !== MAIN && page.titles?.[code]?.trim())) {
    const rows = await read(payload, locale);
    if (!NAMES.some((name) => rows[name].some((row) => isPage(row) && !row.label))) continue;
    const named = Object.fromEntries(NAMES.map((name) => [name, rows[name].map((row) => (isPage(row) && !row.label ? { ...row, label: page.titles![locale] } : row))]));
    await payload.updateGlobal({ slug: 'menus', locale, data: named as never, user });
  }
}
