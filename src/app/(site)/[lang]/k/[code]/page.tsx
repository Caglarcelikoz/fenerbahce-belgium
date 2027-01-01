import { memberTexts, shell, siteLanguage } from '@/site/content';
import { Card } from '@/site/member/card';

export const dynamic = 'force-dynamic'; // nothing is kept per code

export async function generateMetadata() {
  const language = await siteLanguage();
  const [{ name }, { caPublicTitle }] = await Promise.all([shell(language), memberTexts(language)]);
  return { title: `${caPublicTitle} | ${name}`, robots: { index: false }, referrer: 'no-referrer' };
}

/** What an ordinary phone shows after reading a card. Does not look the code up, so a made-up one gives the same answer. */
export default async function CardLinkPage() {
  const { caPublicTitle, caPublicText } = await memberTexts(await siteLanguage());
  return <Card title={caPublicTitle}><p className="text-lg">{caPublicText}</p></Card>;
}
