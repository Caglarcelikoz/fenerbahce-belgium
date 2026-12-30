import 'server-only';
import config from '@payload-config';
import { unstable_cache } from 'next/cache';
import { lang } from 'next/root-params';
import { notFound } from 'next/navigation';
import { getPayload } from 'payload';
import { cache } from 'react';
import { SITE_TAG } from '@/shared/collections/site';
import { isLanguage, type Language, pick, type Translated } from '@/shared/languages/languages';
import { COLOURS, isColour } from '@/shared/site-settings/colours';
import { checkLink, isOwnPage } from '@/shared/site-settings/links';
import { TEXT_KEYS, type Texts } from '@/shared/site-settings/texts';

/** The language of the page being made. */
export async function siteLanguage(): Promise<Language> {
  const code = await lang();
  return typeof code === 'string' && isLanguage(code) ? code : notFound();
}

/** A change in the CMS clears this at once; without that signal it is a minute old at most. */
const keep = <Arguments extends unknown[], Result>(name: string, read: (...given: Arguments) => Promise<Result>) =>
  cache(unstable_cache(read, [name], { tags: [SITE_TAG], revalidate: 60 }));

type Row = { id?: string | null; label?: unknown; link?: string | null; visible?: boolean | null };

function menu(rows: Row[] | null | undefined, language: Language) {
  return (rows ?? []).flatMap(({ id, label, link, visible }) => {
    const shown = pick(label as Translated, language);
    return visible && shown.text && checkLink(link) === true ? [{ id: String(id), ...shown, link: address(link!, language) }] : [];
  });
}

/** The address of one of our pages in this language; an address elsewhere stays as it is. */
export const address = (link: string, language: Language) => (isOwnPage(link) ? `/${language}${link === '/' ? '' : link}` : link);

/** Header, footer, texts and colours for one language. */
export const shell = keep('shell', async (language: Language) => {
  const payload = await getPayload({ config });
  const all = { locale: 'all', depth: 0 } as const;
  const [settings, menus, texts] = await Promise.all([
    payload.findGlobal({ slug: 'site-settings', ...all }),
    payload.findGlobal({ slug: 'menus', ...all }),
    payload.findGlobal({ slug: 'site-texts', locale: language, depth: 0 }),
  ]);
  const { bar } = settings;
  const barText = pick(bar?.text as Translated, language);
  return {
    texts: Object.fromEntries(TEXT_KEYS.map((key) => [key, texts[key] ?? ''])) as Texts,
    name: pick(settings.name as Translated, language).text || 'BFBD',
    legalName: settings.legalName ?? '',
    details: [settings.companyNumber, settings.address].filter((part) => !!part) as string[],
    email: settings.email ?? '',
    socials: (settings.socials ?? []).map(({ id, label, url }) => ({ id: String(id), label, url })),
    bar: bar?.visible && barText.text ? { ...barText, link: bar.link && checkLink(bar.link) === true ? address(bar.link, language) : '' } : null,
    header: menu(menus.header, language),
    footer: menu(menus.footer, language),
    colours: { yellow: isColour(settings.yellow) ? settings.yellow : COLOURS.yellow, navy: isColour(settings.navy) ? settings.navy : COLOURS.navy },
  };
});

export const home = keep('home', async () => {
  const { title, text } = await (await getPayload({ config })).findGlobal({ slug: 'home', locale: 'all', depth: 0 });
  return { title: title as Translated, text: text as Translated };
});
