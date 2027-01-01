// The site speaks four languages. Turkish is the main one: it is always there, and stands in for a missing translation.

export const LANGUAGES = { tr: 'Türkçe', nl: 'Nederlands', fr: 'Français', en: 'English' } as const;
/** For the portal, which is in Turkish only. */
export const LANGUAGES_IN_TURKISH = { tr: 'Türkçe', nl: 'Felemenkçe', fr: 'Fransızca', en: 'İngilizce' } as const;
export type Language = keyof typeof LANGUAGES;
export const LANGUAGE_CODES = Object.keys(LANGUAGES) as Language[];
export const MAIN: Language = 'tr';

export const isLanguage = (code: string): code is Language => Object.hasOwn(LANGUAGES, code);

/** The first language of the browser that we speak, by its own order of preference. */
export function preferredLanguage(header: string | null): Language {
  const wishes = (header ?? '').slice(0, 500).split(',').map((part, order) => {
    const [tag, ...options] = part.trim().toLowerCase().split(';');
    const weight = options.map((option) => /^\s*q=([\d.]+)$/.exec(option)?.[1]).find(Boolean);
    return { code: tag.split('-')[0], weight: weight === undefined ? 1 : Number(weight) || 0, order };
  });
  const best = wishes.filter(({ code, weight }) => isLanguage(code) && weight > 0).sort((a, b) => b.weight - a.weight || a.order - b.order)[0];
  return best ? (best.code as Language) : MAIN;
}

export type Translated = Partial<Record<Language, string | null>> | null | undefined;

/** The text in this language. When it is missing: Turkish, and else whatever there is. */
export function pick(value: Translated, language: Language): { text: string; language: Language } {
  const found = [language, MAIN, ...LANGUAGE_CODES].find((code) => value?.[code]?.trim());
  return found ? { text: value![found]!, language: found } : { text: '', language };
}

/** The languages in which all of these texts really exist. */
export const translatedInto = (...values: Translated[]) => LANGUAGE_CODES.filter((code) => values.every((value) => value?.[code]?.trim()));

/** How each language writes dates and times. */
export const LOCALES = { tr: 'tr-TR', nl: 'nl-BE', fr: 'fr-BE', en: 'en-GB' } as const satisfies Record<Language, string>;
