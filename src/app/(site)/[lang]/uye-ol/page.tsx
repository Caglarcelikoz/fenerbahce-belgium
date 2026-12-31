import type { Metadata } from 'next';
import { identityIsOpen } from '@/shared/identity/seal';
import { LANGUAGE_CODES } from '@/shared/languages/languages';
import { today } from '@/shared/members/periods';
import { countriesIn, PROVINCES_IN } from '@/shared/members/places';
import { applicationForm, shell, siteLanguage } from '@/site/content';
import { ApplicationForm } from '@/site/join/form';
import { Card } from '@/site/member/card';
import { pageMetadata } from '@/site/metadata';

export async function generateMetadata(): Promise<Metadata> {
  const language = await siteLanguage();
  const [{ name }, { texts }] = [await shell(language), await applicationForm(language)];
  return pageMetadata({ path: '/uye-ol', language, languages: LANGUAGE_CODES, siteName: name, title: texts.joTitle, description: texts.joIntro });
}

export default async function JoinPage() {
  const language = await siteLanguage();
  const [{ email }, { texts, open, warning, bylawsPage, privacyPage, questions, fees }] = [await shell(language), await applicationForm(language)];
  if (!open || !identityIsOpen()) {
    return <Card title={texts.joClosedTitle}><p className="text-lg">{texts.joClosedText}</p>{email && <a className="font-semibold" href={`mailto:${email}`}>{email}</a>}</Card>;
  }
  return (
    <main id="content" className="row-start-3">
      <ApplicationForm {...{ warning, bylawsPage, privacyPage, questions, fees }} language={language} texts={texts} today={today()} mail={email} countries={countriesIn(language)} provinces={PROVINCES_IN[language]} />
    </main>
  );
}
