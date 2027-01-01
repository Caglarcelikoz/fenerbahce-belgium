import 'server-only';
import config from '@payload-config';
import { unstable_cache } from 'next/cache';
import { lang } from 'next/root-params';
import { notFound } from 'next/navigation';
import { getPayload } from 'payload';
import { cache } from 'react';
import type { ApplicantFees, Question } from '@/shared/applications/read';
import { FORM_TEXT_KEYS, type FormTexts } from '@/shared/applications/texts';
import { WARNING } from '@/shared/collections/applications';
import { SITE_TAG } from '@/shared/collections/site';
import { isLanguage, type Language, MAIN, pick, type Translated } from '@/shared/languages/languages';
import { today } from '@/shared/members/periods';
import { type Addressed, pageAt, pageOfLink } from '@/shared/pages/addresses';
import { feeOn } from '@/shared/payments/rules';
import { COLOURS, isColour } from '@/shared/site-settings/colours';
import { CONTENT_TEXT_KEYS, type ContentTexts } from '@/shared/site-settings/content-texts';
import { checkLink, isOwnPage } from '@/shared/site-settings/links';
import { MEMBER_TEXT_KEYS, type MemberTexts } from '@/shared/site-settings/member-texts';
import { TEXT_KEYS, type Texts } from '@/shared/site-settings/texts';

/** The language of the page being made. */
export async function siteLanguage(): Promise<Language> {
  const code = await lang();
  return typeof code === 'string' && isLanguage(code) ? code : notFound();
}

/** A change in the CMS clears this at once; without that signal it is a minute old at most. It outlives a release, so `name` has to change when the shape does. */
export const keep = <Arguments extends unknown[], Result>(name: string, read: (...given: Arguments) => Promise<Result>) =>
  cache(unstable_cache(read, [name], { tags: [SITE_TAG], revalidate: 60 }));

/** The cache shows its first visitor an old answer after a quiet time. Part of the question, this keeps what depends on the hour from being late. */
export function timely<Arguments extends unknown[], Result>(name: string, read: (...given: Arguments) => Promise<Result>) {
  const kept = keep(name, (...all: [round: number, ...Arguments]) => read(...(all.slice(1) as Arguments)));
  return (...given: Arguments) => kept(Math.floor(Date.now() / 20_000), ...given);
}

type Row = { id?: string | null; label?: unknown; link?: string | null; visible?: boolean | null };

/** A link to a page that is a draft or was removed stays away, so the menu never leads nowhere. */
function menu(rows: Row[] | null | undefined, language: Language, pages: Addressed[]) {
  return (rows ?? []).flatMap(({ id, label, link, visible }) => {
    const shown = pick(label as Translated, language);
    const page = pageOfLink(link);
    return visible && shown.text && checkLink(link) === true && (!page || pageAt(pages, page)) ? [{ id: String(id), ...shown, link: address(link!, language) }] : [];
  });
}

/** The address of one of our pages in this language; an address elsewhere stays as it is. */
export const address = (link: string, language: Language) => (isOwnPage(link) ? `/${language}${link === '/' ? '' : link}` : link);

/** Header, footer, texts and colours for one language. */
export const shell = keep(`shell-2:${TEXT_KEYS}`, async (language: Language) => {
  const payload = await getPayload({ config });
  const all = { locale: 'all', depth: 0 } as const;
  const [settings, menus, texts, { docs: pages }] = await Promise.all([
    payload.findGlobal({ slug: 'site-settings', ...all }),
    payload.findGlobal({ slug: 'menus', ...all }),
    payload.findGlobal({ slug: 'site-texts', locale: language, depth: 0 }),
    payload.find({ collection: 'pages', where: { [`state.${MAIN}`]: { equals: 'published' } }, pagination: false, ...all, select: { address: true, oldAddresses: true } }),
  ]);
  const { bar } = settings;
  const barText = pick(bar?.text as Translated, language);
  return {
    texts: Object.fromEntries(TEXT_KEYS.map((key) => [key, texts[key] ?? ''])) as Texts,
    name: pick(settings.name as Translated, language).text || 'BFBD',
    legalName: [settings.legalName, settings.legalForm].filter(Boolean).join(' '),
    address: settings.address ?? '',
    visitors: settings.visitors !== false,
    details: [settings.address, settings.companyNumber, settings.register].filter((part) => !!part) as string[],
    email: settings.email ?? '',
    socials: (settings.socials ?? []).map(({ id, label, url }) => ({ id: String(id), label, url })),
    bar: bar?.visible && barText.text ? { ...barText, link: bar.link && checkLink(bar.link) === true ? address(bar.link, language) : '' } : null,
    header: menu(menus.header, language, pages),
    footer: menu(menus.footer, language, pages),
    colours: { yellow: isColour(settings.yellow) ? settings.yellow : COLOURS.yellow, navy: isColour(settings.navy) ? settings.navy : COLOURS.navy },
  };
});

/** The words of news and other pages with content. */
export const contentTexts = keep(`content-texts:${CONTENT_TEXT_KEYS}`, async (language: Language) => {
  const texts = await (await getPayload({ config })).findGlobal({ slug: 'content-texts', locale: language, depth: 0 });
  return Object.fromEntries(CONTENT_TEXT_KEYS.map((key) => [key, texts[key] ?? ''])) as ContentTexts;
});

/** Apart from `shell`, because only members see these. */
export const memberTexts = keep(`member-texts:${MEMBER_TEXT_KEYS}`, async (language: Language) => {
  const texts = await (await getPayload({ config })).findGlobal({ slug: 'member-texts', locale: language, depth: 0 });
  return Object.fromEntries(MEMBER_TEXT_KEYS.map((key) => [key, texts[key] ?? ''])) as MemberTexts;
});

export const home = keep('home', async () => {
  const { title, text } = await (await getPayload({ config })).findGlobal({ slug: 'home', locale: 'all', depth: 0 });
  return { title: title as Translated, text: text as Translated };
});

type Labelled = { id?: string | null; label?: unknown };
export type AskedQuestion = Question & { label: string; names: Record<string, string>; /** For the board, which reads Turkish. */ turkish: Record<string, string> };

/** The application form in one language. Whether identity data may be saved is asked by the page itself, because that is no setting of the CMS. */
export const applicationForm = keep(`application-form:${FORM_TEXT_KEYS}`, async (language: Language) => {
  const payload = await getPayload({ config });
  const [texts, form, { docs: years }] = await Promise.all([payload.findGlobal({ slug: 'application-texts', locale: language, depth: 0 }), payload.findGlobal({ slug: 'application-form', locale: 'all', depth: 0 }), payload.find({ collection: 'fees', pagination: false, depth: 0 })]);
  const fee = (type: keyof ApplicantFees) => feeOn(years, type, today());
  const names = (rows: Labelled[], code: Language) => Object.fromEntries(rows.map(({ id, label }) => [String(id), pick(label as Translated, code).text]));
  return {
    texts: Object.fromEntries(FORM_TEXT_KEYS.map((key) => [key, texts[key] ?? ''])) as FormTexts,
    open: !!form.open && !!form.bylawsVersion,
    warning: (form.warning as unknown as Translated)?.[language] || WARNING[language],
    bylawsVersion: form.bylawsVersion ?? '',
    bylawsPage: address(form.bylawsPage, language),
    privacyPage: address(form.privacyPage, language),
    questions: (form.questions ?? []).filter(({ visible }) => visible).map((question): AskedQuestion => {
      const choices = question.choices ?? [];
      return {
        id: String(question.id), kind: question.kind, required: !!question.required, label: pick(question.label as unknown as Translated, language).text,
        choices: choices.map(({ id }) => String(id)), names: names(choices, language), turkish: { ...names(choices, MAIN), label: pick(question.label as unknown as Translated, MAIN).text },
      };
    }),
    fees: { standard: fee('standard'), women: fee('women'), youth: fee('youth') },
  };
});
