import Link from 'next/link';
import { shell, siteLanguage } from '@/site/content';
import { codeStep } from '@/site/member/actions';
import { Card } from '@/site/member/card';
import { Form } from '@/site/member/form';

export const dynamic = 'force-dynamic';

export async function generateMetadata() {
  const { texts, name } = await shell(await siteLanguage());
  return { title: `${texts.inCodeTitle} | ${name}`, robots: { index: false } };
}

export default async function CodePage() {
  const language = await siteLanguage();
  const { texts } = await shell(language);
  return (
    <Card title={texts.inCodeTitle}>
      <p className="text-lg">{texts.inCodeText}</p>
      <Form action={codeStep} language={language} button={texts.inButton} wait={texts.inWait} code={texts.inCode} errors={{ wrong: texts.inWrong, expired: texts.inExpired }} />
      <p>{texts.inNoMail}</p>
      <p><Link className="inline-flex min-h-11 items-center font-semibold" href={`/${language}/giris`} prefetch={false}>{texts.inAgain}</Link></p>
    </Card>
  );
}
