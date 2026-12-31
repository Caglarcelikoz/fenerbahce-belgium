import type { Payload } from 'payload';
import { type Language, MAIN } from '@/shared/languages/languages';

const says = (tr: string, nl: string, fr: string, en: string) => ({ tr, nl, fr, en });

/** Two questions of the form the association used before. The board can switch them off. */
const questions = [
  says('Eğitim durumun', 'Je opleiding', 'Votre formation', 'Your education'),
  says('Üye olduğun diğer dernekler', 'Andere verenigingen waarvan je lid bent', 'Autres associations dont vous êtes membre', 'Other associations you belong to'),
];

/** Returns false when someone already worked on the form. Online it starts closed (R6). */
export async function fillForm(payload: Payload, open = false) {
  const saved = await payload.findGlobal({ slug: 'application-form', locale: MAIN, depth: 0 });
  if (saved.createdAt) return false;
  const { questions: rows } = await payload.updateGlobal({
    slug: 'application-form', locale: MAIN,
    data: { questions: questions.map((label) => ({ label: label.tr, kind: 'text' as const, required: false, visible: true })), ...(open && { open, bylawsVersion: 'Örnek tüzük, 2007' }) },
  });
  for (const locale of ['nl', 'fr', 'en'] satisfies Language[]) {
    await payload.updateGlobal({ slug: 'application-form', locale, data: { questions: (rows ?? []).map((row, i) => ({ ...row, label: questions[i][locale] })) } });
  }
  return true;
}
