'use server';

import { type Problems, readApplication } from '@/shared/applications/read';
import { receive } from '@/shared/applications/receive';
import { text } from '@/shared/form-data';
import { MAX_BYTES } from '@/shared/files/uploads';
import { identityIsOpen } from '@/shared/identity/seal';
import { isLanguage, MAIN } from '@/shared/languages/languages';
import { today } from '@/shared/members/periods';
import { applicationForm } from '@/site/content';
import { payloadClient, siteOnly, sourceOf } from '@/site/member/session';

export type Sent = { done: true } | { problems: Problems } | { error: 'too-many' | 'closed' };

const YES_NO: Record<string, string> = { yes: 'Evet', no: 'Hayır' };

/** Can be called by anyone, so it checks everything the form checked, and more. */
export async function sendApplication(form: FormData): Promise<Sent> {
  await siteOnly();
  // A field nobody sees. Only a program fills it in, and it may think that it worked.
  if (text(form, 'website')) return { done: true };
  const code = text(form, 'lang');
  const language = isLanguage(code) ? code : MAIN;
  const { open, questions, bylawsVersion } = await applicationForm(language);
  if (!open || !identityIsOpen()) return { error: 'closed' };

  const { problems, data, numbers, answers } = readApplication((name) => text(form, name), questions, today());
  const [portrait, copy] = [form.get('portrait'), form.get('copy')];
  for (const [name, file] of [['portrait', portrait], ['copy', copy]] as const) {
    if (!(file instanceof File) || !file.size) problems[name] = 'required';
    else if (file.size > MAX_BYTES) problems[name] = 'large';
  }
  const key = text(form, 'key');
  if (Object.keys(problems).length || !(portrait instanceof File) || !(copy instanceof File)) return { problems };
  if (!/^[\da-f-]{36}$/.test(key)) throw new Error('An application came in without a key.');

  const asked = new Map(questions.map((question) => [question.id, question]));
  const result = await receive(await payloadClient(), {
    problems, data, numbers, key, language, bylawsVersion,
    answers: answers.map(({ id, answer }) => {
      const { kind, turkish } = asked.get(id)!;
      return { id, question: turkish.label, answer: kind === 'choice' ? turkish[answer] : kind === 'yes-no' ? YES_NO[answer] : answer };
    }),
    source: await sourceOf(),
    portrait: Buffer.from(await portrait.arrayBuffer()),
    copy: Buffer.from(await copy.arrayBuffer()),
  });
  return 'tooMany' in result ? { error: 'too-many' } : result;
}
