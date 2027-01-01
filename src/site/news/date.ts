import { type Language, LOCALES } from '@/shared/languages/languages';

/** "1 Ocak 2027", as the day is in Belgium. */
export const longDate = (moment: string, language: Language) => new Intl.DateTimeFormat(LOCALES[language], { dateStyle: 'long', timeZone: 'Europe/Brussels' }).format(new Date(moment));
