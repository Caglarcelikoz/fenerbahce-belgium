import { lookAt } from '@/shared/references/references';
import { applicationForm, shell, siteLanguage } from '@/site/content';
import { Card } from '@/site/member/card';
import { payloadClient } from '@/site/member/session';
import { ReferenceForm } from '@/site/reference/form';

export const dynamic = 'force-dynamic';

export async function generateMetadata() {
  const language = await siteLanguage();
  const [{ name }, { texts }] = [await shell(language), await applicationForm(language)];
  return { title: `${texts.joReferences} | ${name}`, robots: { index: false }, referrer: 'no-referrer' };
}

/** From the mail to a member who was named as a reference, or to an applicant who has to name another one. */
export default async function ReferencePage({ params }: { params: Promise<{ link: string }> }) {
  const [{ texts }, { link }] = [await applicationForm(await siteLanguage()), await params];
  const asked = await lookAt(await payloadClient(), link.slice(0, 100));
  return (
    <Card title={asked?.asks === 'other' ? texts.rfOtherTitle : asked ? texts.rfTitle : texts.joReferences}>
      {asked ? <ReferenceForm link={link} asked={asked} texts={texts} /> : <p className="text-lg">{texts.rfExpired}</p>}
    </Card>
  );
}
