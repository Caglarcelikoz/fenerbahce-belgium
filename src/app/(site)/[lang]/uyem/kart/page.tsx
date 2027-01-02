import Link from 'next/link';
import { payCode } from '@/shared/payments/pay-link';
import { Card, readCard } from '@/site/card/card';
import { Keep } from '@/site/card/keep';
import { memberTexts, shell, siteLanguage } from '@/site/content';
import { payloadClient, requireMember } from '@/site/member/session';

export async function generateMetadata() {
  const language = await siteLanguage();
  const [{ name }, { caTitle }] = await Promise.all([shell(language), memberTexts(language)]);
  return { title: `${caTitle} | ${name}`, robots: { index: false } };
}

export default async function CardPage() {
  const language = await siteLanguage();
  const { member: id } = await requireMember(language);
  const payload = await payloadClient();
  const [{ texts }, card, read] = await Promise.all([shell(language), memberTexts(language), readCard(payload, id)]);
  const { photo, first } = read;
  return (
    <div className="grid items-start gap-x-12 gap-y-7 md:grid-cols-[minmax(0,420px)_minmax(0,1fr)]">
      <h1 className="sr-only">{card.caTitle}</h1>
      <Card read={read} address={`/${language}/uyem/kart/durum`} texts={texts} card={card} />
      <div className="grid gap-5">
        {!photo && <p className="rounded-xl bg-soft px-5 py-4">{card.caNoPhoto}</p>}
        {first.state !== 'active' && <p className="grid justify-items-start gap-3">{first.state === 'lapsed' && card.caSame}<Link className="button" href={`/${language}/odeme/${payCode(id)}`} prefetch={false}>{texts.mePay}</Link></p>}
        <section className="grid gap-2 [@media(display-mode:standalone)]:hidden">
          <h2 className="text-lg font-semibold">{card.caHome}</h2>
          <p>{card.caHomeIphone}</p>
          <p>{card.caHomeAndroid}</p>
          <p className="text-sm">{card.caHomeSignIn}</p>
        </section>
      </div>
      <Keep language={language} />
    </div>
  );
}
