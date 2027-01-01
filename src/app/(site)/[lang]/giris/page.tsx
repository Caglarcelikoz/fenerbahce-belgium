import { redirect } from 'next/navigation';
import { Forget } from '@/site/card/keep';
import { shell, siteLanguage } from '@/site/content';
import { askStep } from '@/site/member/actions';
import { Card } from '@/site/member/card';
import { Form } from '@/site/member/form';
import { currentMember } from '@/site/member/session';

export async function generateMetadata() {
  const { texts, name } = await shell(await siteLanguage());
  return { title: `${texts.inTitle} | ${name}` };
}

export default async function SignInPage() {
  const language = await siteLanguage();
  if (await currentMember()) redirect(`/${language}/uyem`);
  const { texts } = await shell(language);
  return (
    <Card title={texts.inTitle}>
      <Forget />
      <p className="text-lg">{texts.inText}</p>
      <Form action={askStep} language={language} button={texts.inSend} wait={texts.inWait} email={{ label: texts.inEmail, autoFocus: true }} errors={{ email: texts.inBadEmail, 'too-many': texts.inTooMany }} />
    </Card>
  );
}
