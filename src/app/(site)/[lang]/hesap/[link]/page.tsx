import { cookies } from 'next/headers';
import Link from 'next/link';
import { fileOf } from '@/shared/files/private-files';
import { lacking, memberBehind, stepOf } from '@/shared/member-access/activation';
import { today } from '@/shared/members/periods';
import { countriesIn, HOME_COUNTRY, PROVINCES_IN } from '@/shared/members/places';
import { addressStep, openStep, otherAddress, proveStep } from '@/site/activation/actions';
import { STEP_COOKIE } from '@/site/activation/cookie';
import { applicationForm, memberTexts, shell, siteLanguage } from '@/site/content';
import { Card } from '@/site/member/card';
import { Form, Send } from '@/site/member/form';
import { payloadClient } from '@/site/member/session';
import { MissingForm } from '@/site/missing/form';

export const dynamic = 'force-dynamic';

export async function generateMetadata() {
  const language = await siteLanguage();
  const [{ name }, { acTitle }] = await Promise.all([shell(language), memberTexts(language)]);
  return { title: `${acTitle} | ${name}`, robots: { index: false }, referrer: 'no-referrer' };
}

/** The personal link from the board. Opening it changes nothing, and it shows nothing of what we have but the first name. */
export default async function ActivationPage({ params }: { params: Promise<{ link: string }> }) {
  const [language, payload] = [await siteLanguage(), await payloadClient()];
  const link = (await params).link.slice(0, 100);
  const [{ texts }, words, found] = await Promise.all([shell(language), memberTexts(language), memberBehind(payload, link)]);
  if (!found) {
    return (
      <Card title={words.acTitle}>
        <p className="text-lg">{words.acExpired}</p>
        <Link className="button justify-self-start" href={`/${language}/giris`} prefetch={false}>{texts.inTitle}</Link>
      </Card>
    );
  }
  const { member } = found;
  const step = await stepOf(payload, member.id, (await cookies()).get(STEP_COOKIE)?.value);
  const named = (text: string) => text.replace('{ad}', () => member.firstName);
  const errors = { email: texts.inBadEmail, 'too-many': texts.inTooMany, wrong: texts.inWrong, taken: texts.meTaken };
  const head = (no: number) => <p className="font-semibold">{words.acStep.replace('{no}', String(no))}</p>;
  const other = <form action={otherAddress}><Send wait={texts.inWait} quiet>{words.acOther}</Send></form>;

  if (!step) {
    return (
      <Card title={words.acTitle}>
        {head(1)}
        <p className="text-lg">{named(words.acEmailText)}</p>
        <Form key="email" action={addressStep} language={language} link={link} button={texts.inSend} wait={texts.inWait} email={{ label: texts.inEmail }} errors={{ ...errors, expired: words.acExpired }} />
      </Card>
    );
  }
  if (!step.proven) {
    return (
      <Card title={words.acTitle}>
        {head(2)}
        <p className="text-lg wrap-anywhere">{words.acCodeText.replace('{eposta}', () => step.email)}</p>
        <Form key="code" action={proveStep} language={language} link={link} button={words.acConfirm} wait={texts.inWait} code={texts.inCode} errors={{ ...errors, expired: texts.inExpired }} />
        {other}
      </Card>
    );
  }
  const [form, portrait] = await Promise.all([applicationForm(language), fileOf(payload, { member: member.id }, 'portrait')]);
  return (
    <Card title={words.acTitle}>
      {head(3)}
      <MissingForm key="data" link={link} language={language} asked={lacking(member, !!portrait)} country={member.country ?? HOME_COUNTRY} privacyPage={form.privacyPage} save={openStep}
        words={{ intro: named(words.acDataText), send: words.acOpen, expired: words.acExpired, taken: texts.meTaken }}
        texts={form.texts} today={today()} countries={countriesIn(language, member.country)} provinces={PROVINCES_IN[language]} />
    </Card>
  );
}
