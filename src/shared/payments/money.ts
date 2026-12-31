import type { Language } from '@/shared/languages/languages';
import { euro } from './labels';

const LOCALES = { tr: 'tr-TR', nl: 'nl-BE', fr: 'fr-BE', en: 'en-GB' } as const;

/** An amount as people who speak this language write it. */
export const money = (amount: number, language: Language) =>
  language === 'tr' ? euro(amount) : new Intl.NumberFormat(LOCALES[language], { style: 'currency', currency: 'EUR', minimumFractionDigits: Number.isInteger(amount) ? 0 : 2 }).format(amount);
