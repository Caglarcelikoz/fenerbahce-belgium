import type { Language } from '@/shared/languages/languages';

const LOCALES = { tr: 'tr-TR', nl: 'nl-BE', fr: 'fr-BE', en: 'en-GB' } as const;

/** "1 Ocak 2027", as the day is in Belgium. */
export const longDate = (moment: string, language: Language) => new Intl.DateTimeFormat(LOCALES[language], { dateStyle: 'long', timeZone: 'Europe/Brussels' }).format(new Date(moment));
