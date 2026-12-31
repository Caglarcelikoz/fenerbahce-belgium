import Link from 'next/link';
import { isUsable } from '@/shared/member-access/sign-in';
import { shell, siteLanguage } from '@/site/content';
import { confirmEmailStep } from '@/site/member/actions';
import { Card } from '@/site/member/card';
import { Form } from '@/site/member/form';
import { payloadClient } from '@/site/member/session';

export const dynamic = 'force-dynamic';

export async function generateMetadata() {
  const { texts, name } = await shell(await siteLanguage());
  return { title: `${texts.meConfirmTitle} | ${name}`, robots: { index: false }, referrer: 'no-referrer' };
}

export default async function ConfirmEmailPage({ params }: { params: Promise<{ link: string }> }) {
  const language = await siteLanguage();
  const [{ texts }, { link }] = [await shell(language), await params];
  const usable = await isUsable(await payloadClient(), link, 'new-email');
  return (
    <Card title={texts.meConfirmTitle}>
      {usable && <p className="text-lg">{texts.meConfirmText}</p>}
      {/* Stays the same form after the press, so its answer is not replaced by "no longer works". */}
      <Form action={confirmEmailStep} language={language} button={texts.meConfirm} wait={texts.inWait} link={link} done={texts.meConfirmed} errors={{ expired: texts.inExpired, taken: texts.meTaken }} />
      <p><Link className="inline-flex min-h-11 items-center font-semibold" href={`/${language}/uyem/bilgi`} prefetch={false}>{texts.meAccount}</Link></p>
    </Card>
  );
}
