import Link from 'next/link';
import { isUsable } from '@/shared/member-access/sign-in';
import { shell, siteLanguage } from '@/site/content';
import { linkStep } from '@/site/member/actions';
import { Card } from '@/site/member/card';
import { Form } from '@/site/member/form';
import { payloadClient } from '@/site/member/session';

export const dynamic = 'force-dynamic';

export async function generateMetadata() {
  const { texts, name } = await shell(await siteLanguage());
  return { title: `${texts.inTitle} | ${name}`, robots: { index: false }, referrer: 'no-referrer' };
}

/** Opening the link does nothing yet: mail programs open links too. */
export default async function SignInLinkPage({ params }: { params: Promise<{ link: string }> }) {
  const language = await siteLanguage();
  const [{ texts }, { link }] = [await shell(language), await params];
  const usable = await isUsable(await payloadClient(), link, 'sign-in');
  return (
    <Card title={texts.inTitle}>
      <p className="text-lg">{usable ? texts.inLinkText : texts.inExpired}</p>
      {usable ? <Form action={linkStep} language={language} button={texts.inButton} wait={texts.inWait} link={link} errors={{ expired: texts.inExpired }} />
        : <Link className="button justify-self-start" href={`/${language}/giris`} prefetch={false}>{texts.inAgain}</Link>}
    </Card>
  );
}
