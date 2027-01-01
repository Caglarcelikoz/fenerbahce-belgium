import Link from 'next/link';
import { cardCodeOf, cardLink } from '@/shared/card/code';
import { memberNumberText } from '@/shared/members/labels';
import { payCode } from '@/shared/payments/pay-link';
import { qrOf } from '@/shared/qr';
import { Keep } from '@/site/card/keep';
import { liveStatus, photoOf, STATUS_FIELDS } from '@/site/card/read';
import { Status } from '@/site/card/status';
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
  const [{ texts }, card, member, photo, code] = await Promise.all([
    shell(language),
    memberTexts(language),
    payload.findByID({ collection: 'members', id, depth: 0, select: { ...STATUS_FIELDS, firstName: true, lastName: true, memberNumber: true } }),
    photoOf(payload, id),
    cardCodeOf(payload, id),
  ]);
  const first = liveStatus(member);
  const { size, path } = qrOf(cardLink(code));
  const own = `/${language}/uyem/kart`;
  return (
    <div className="grid items-start gap-x-12 gap-y-7 md:grid-cols-[minmax(0,420px)_minmax(0,1fr)]">
      <h1 className="sr-only">{card.caTitle}</h1>
      <section className="overflow-hidden rounded-2xl border-2 border-navy bg-white">
        <Status first={first} address={`${own}/durum`} texts={{
          active: texts.meActive, lapsed: texts.meLapsed, deactivated: texts.meLapsed, 'awaiting-payment': texts.meAwaiting, until: card.caUntil, ended: card.caEnded, checked: card.caChecked,
          checking: card.caChecking, offline: card.caOffline, offlineText: card.caOfflineText,
        }} />
        <div className="flex items-center gap-4 px-5 pt-4">
          {photo
            // eslint-disable-next-line @next/next/no-img-element -- private: it may never pass through the image cache
            ? <img className="h-24 w-18 flex-none rounded-lg bg-soft sm:h-28 sm:w-21 object-cover" src={photo.link} alt={`${member.firstName} ${member.lastName}`} width={84} height={112} />
            : <span className="grid h-24 w-18 flex-none sm:h-28 sm:w-21 place-items-center rounded-lg bg-navy font-display text-[34px] font-extrabold text-yellow" aria-hidden>{(member.firstName[0] ?? '') + (member.lastName[0] ?? '')}</span>}
          <div className="min-w-0">
            <p className="font-display text-[32px]/none font-extrabold wrap-anywhere">{member.firstName} {member.lastName}</p>
            <p className="pt-1 text-lg font-semibold tabular-nums">{member.memberNumber ? memberNumberText(member.memberNumber) : <span className="text-sm font-normal">{texts.meNumber}: {texts.meNoNumber}</span>}</p>
          </div>
        </div>
        <svg viewBox={`0 0 ${size} ${size}`} className="mx-auto w-full max-w-85 bg-white" shapeRendering="crispEdges" role="img" aria-label={card.caTitle}><path d={path} fill="#000" /></svg>
        <p className="px-5 pb-4 text-center">{card.caDoor}</p>
      </section>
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
