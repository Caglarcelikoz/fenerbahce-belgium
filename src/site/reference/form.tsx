'use client';

import { useActionState } from 'react';
import type { Problem as Mistake } from '@/shared/applications/read';
import type { FormTexts } from '@/shared/applications/texts';
import { Field } from '@/site/join/fields';
import { Send } from '@/site/member/form';
import { answerStep, type Given, otherStep } from './actions';

type Texts = Pick<FormTexts, 'rfText' | 'rfYes' | 'rfNo' | 'rfThanks' | 'rfExpired' | 'rfOtherText' | 'rfSend' | 'joSending' | 'joReferenceName' | 'joReferenceContact' | 'joRequired' | 'joBadContact' | 'joSameReference' | 'joOwnReference'>;
type Asked = { asks: 'know'; person: string } | { asks: 'other'; firstName: string; person: string };

/** Nothing happens until someone presses a button, so a mail scanner that opens the link answers nothing. */
export function ReferenceForm({ link, asked, texts }: { link: string; asked: Asked; texts: Texts }) {
  const [state, submit, sending] = useActionState<Given, FormData>(asked.asks === 'know' ? answerStep : otherStep, {});
  if (state.done) return <p role="status" className="rounded-lg border-2 border-navy px-4 py-3 text-lg font-semibold">{texts.rfThanks}</p>;
  if (state.expired) return <p role="status" className="text-lg">{texts.rfExpired}</p>;
  const say = (mistake?: Mistake) => mistake && { required: texts.joRequired, same: texts.joSameReference, self: texts.joOwnReference }[mistake as string] || (mistake && texts.joBadContact);
  return asked.asks === 'know' ? (
    <form action={submit} className="grid gap-4">
      <input type="hidden" name="link" value={link} />
      <p className="text-lg">{texts.rfText.replace('{kisi}', () => asked.person)}</p>
      <button className="button min-h-13 cursor-pointer text-lg disabled:opacity-70" name="answer" value="yes" disabled={sending}>{texts.rfYes}</button>
      <button className="min-h-13 cursor-pointer rounded-lg border-2 border-navy bg-white px-5 text-lg font-semibold hover:bg-navy hover:text-white disabled:opacity-70" name="answer" value="no" disabled={sending}>{texts.rfNo}</button>
    </form>
  ) : (
    <form action={submit} className="grid gap-4" noValidate>
      <input type="hidden" name="link" value={link} />
      <p className="text-lg">{texts.rfOtherText.replace('{ad}', () => asked.firstName).replace('{kisi}', () => asked.person)}</p>
      <Field name="name" label={texts.joReferenceName} problem={say(state.problems?.name)}>{(field) => <input key={state.typed?.name} {...field} autoComplete="off" maxLength={160} defaultValue={state.typed?.name} aria-required />}</Field>
      <Field name="contact" label={texts.joReferenceContact} problem={say(state.problems?.contact)}>{(field) => <input key={state.typed?.contact} {...field} autoComplete="off" autoCapitalize="none" maxLength={255} defaultValue={state.typed?.contact} aria-required />}</Field>
      <Send wait={texts.joSending}>{texts.rfSend}</Send>
    </form>
  );
}
