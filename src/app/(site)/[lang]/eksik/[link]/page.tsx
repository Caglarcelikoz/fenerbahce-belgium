import { askedOf } from '@/shared/applications/missing';
import { askedBehind } from '@/shared/applications/review';
import { today } from '@/shared/members/periods';
import { countriesIn, PROVINCES_IN } from '@/shared/members/places';
import { applicationForm, shell, siteLanguage } from '@/site/content';
import { Card } from '@/site/member/card';
import { payloadClient } from '@/site/member/session';
import { completeApplication } from '@/site/missing/actions';
import { MissingForm } from '@/site/missing/form';

export const dynamic = 'force-dynamic';

export async function generateMetadata() {
  const language = await siteLanguage();
  const [{ name }, { texts }] = [await shell(language), await applicationForm(language)];
  return { title: `${texts.miTitle} | ${name}`, robots: { index: false }, referrer: 'no-referrer' };
}

/** From the mail to an applicant who has to complete something. Shows nothing of what we already have but the first name. */
export default async function MissingPage({ params }: { params: Promise<{ link: string }> }) {
  const language = await siteLanguage();
  const [{ texts }, { link }] = [await applicationForm(language), await params];
  const application = await askedBehind(await payloadClient(), link.slice(0, 100));
  return (
    <Card title={texts.miTitle}>
      {application
        ? <MissingForm link={link} language={language} asked={askedOf(application)} save={completeApplication} words={{ intro: texts.miText.replace('{ad}', () => application.firstName), send: texts.rfSend, expired: texts.rfExpired, thanks: texts.miThanks }} country={application.country} texts={texts} today={today()} countries={countriesIn(language)} provinces={PROVINCES_IN[language]} />
        : <p className="text-lg">{texts.rfExpired}</p>}
    </Card>
  );
}
