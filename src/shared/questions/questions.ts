import { type Language, MAIN, pick, type Translated } from '@/shared/languages/languages';

// Questions the board adds to a form itself: the application form and the registration for an event use the same ones.

export const QUESTION_KINDS = { text: 'Kısa metin', long: 'Uzun metin', 'yes-no': 'Evet / Hayır', choice: 'Listeden seçim' } as const;

export type Question = { id: string; kind: keyof typeof QUESTION_KINDS; required: boolean; choices: string[] };
export type AskedQuestion = Question & { label: string; names: Record<string, string>; /** For the board, which reads Turkish. */ turkish: Record<string, string> };

type Labelled = { id?: string | null; label?: unknown };
type Saved = Labelled & { kind: Question['kind']; required?: boolean | null; visible?: boolean | null; choices?: Labelled[] | null };

const names = (rows: Labelled[], language: Language) => Object.fromEntries(rows.map(({ id, label }) => [String(id), pick(label as Translated, language).text]));

/** What the form asks, from rows that were read in all languages. */
export const questionsIn = (rows: Saved[] | null | undefined, language: Language) =>
  (rows ?? []).filter(({ visible }) => visible).map((question): AskedQuestion => {
    const choices = question.choices ?? [];
    return {
      id: String(question.id), kind: question.kind, required: !!question.required, label: pick(question.label as Translated, language).text,
      choices: choices.map(({ id }) => String(id)), names: names(choices, language), turkish: { ...names(choices, MAIN), label: pick(question.label as Translated, MAIN).text },
    };
  });

export const fieldOf = (question: string) => `question-${question}`;

/** What was answered, and which fields still need an answer. */
export function readAnswers(typed: (name: string) => string, questions: Question[]) {
  const missing: string[] = [];
  const answers = questions.flatMap(({ id, kind, required, choices }) => {
    const answer = typed(fieldOf(id)).slice(0, kind === 'long' ? 2000 : 200);
    const known = kind === 'choice' ? choices : kind === 'yes-no' ? ['yes', 'no'] : null;
    if (answer && (!known || known.includes(answer))) return [{ id, answer }];
    if (required) missing.push(fieldOf(id));
    return [];
  });
  return { answers, missing };
}

const YES_NO: Record<string, string> = { yes: 'Evet', no: 'Hayır' };

/** With the question as it was asked, so a later change in the form does not change what someone answered. */
export function inTurkish(answers: { id: string; answer: string }[], questions: AskedQuestion[]) {
  const asked = new Map(questions.map((question) => [question.id, question]));
  return answers.map(({ id, answer }) => {
    const { kind, turkish } = asked.get(id)!;
    return { question: turkish.label, answer: kind === 'choice' ? turkish[answer] : kind === 'yes-no' ? YES_NO[answer] : answer };
  });
}
