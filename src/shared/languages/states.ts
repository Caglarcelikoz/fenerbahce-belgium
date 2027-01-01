import { type Language, LANGUAGE_CODES, type Translated } from './languages';

export type TextState = 'published' | 'draft' | 'missing';
type Stated = { title?: Translated; state?: Partial<Record<Language, string | null>> | null };

/** How far each language of a text is. A text that only has the standing "draft" has not been started. */
export const textStates = ({ title, state }: Stated): [Language, TextState][] =>
  LANGUAGE_CODES.map((code) => [code, state?.[code] === 'published' ? 'published' : title?.[code]?.trim() ? 'draft' : 'missing']);
