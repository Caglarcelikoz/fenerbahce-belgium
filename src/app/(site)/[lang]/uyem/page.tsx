import Link from 'next/link';
import { dateText, memberNumberText } from '@/shared/members/labels';
import { memberStatus } from '@/shared/members/status';
import { fill } from '@/shared/messages/messages';
import { payCode } from '@/shared/payments/pay-link';
import { toPay } from '@/shared/payments/to-pay';
import { Face } from '@/site/card/face';
import { memberTexts, shell, siteLanguage } from '@/site/content';
import { payloadClient, requireMember } from '@/site/member/session';

export async function generateMetadata() {
  const { texts, name } = await shell(await siteLanguage());
  return { title: `${texts.meOverview} | ${name}`, robots: { index: false } };
}

export default async function MemberHome() {
  const language = await siteLanguage();
  const { member: id } = await requireMember(language);
  const payload = await payloadClient();
  const [{ texts }, card, member, due] = await Promise.all([
    shell(language),
    memberTexts(language),
    payload.findByID({ collection: 'members', id, depth: 0, select: { firstName: true, lastName: true, memberNumber: true, validUntil: true, deactivatedOn: true, feeType: true } }),
    toPay(payload, id),
  ]);
  const state = memberStatus(member);
  const until = member.validUntil && member.feeType !== 'child' ? dateText(member.validUntil) : null;
  const facts = [
    [texts.meStatus, { active: texts.meActive, lapsed: texts.meLapsed, 'awaiting-payment': texts.meAwaiting, deactivated: texts.meLapsed }[state]],
    [texts.meNumber, member.memberNumber ? memberNumberText(member.memberNumber) : texts.meNoNumber],
    ...(until ? [[texts.meValid, until]] : []),
  ];
  const mustPay = due?.state === 'pay' || due?.state === 'not-ready';
  const warning = !member.validUntil ? texts.payWarnFirst : fill(state === 'lapsed' ? texts.payWarnEnded : texts.payWarnEnds, { tarih: dateText(member.validUntil) });
  return (
    <>
      <h1 className="text-[clamp(38px,6vw,68px)]">{fill(texts.meHello, { ad: member.firstName })}</h1>
      {mustPay && (
        <div className="grid justify-items-start gap-4 rounded-xl bg-yellow px-5 py-4">
          <p className="text-lg font-semibold">{warning}</p>
          <Link className="button" href={`/${language}/odeme/${payCode(id)}`} prefetch={false}>{texts.mePay}</Link>
        </div>
      )}
      <div className="grid items-start gap-x-12 gap-y-7 md:grid-cols-[360px_minmax(0,1fr)]">
        <div className="grid justify-items-start gap-5">
          <Face name={`${member.firstName} ${member.lastName}`} number={member.memberNumber ? memberNumberText(member.memberNumber) : ''} until={until} words={{ number: texts.meNumber, until: texts.meValid }} />
          <Link className="button min-h-13 w-full max-w-90 bg-yellow text-lg text-navy hover:underline" href={`/${language}/uyem/kart`} prefetch={false}>{card.caShow}</Link>
        </div>
        <dl className="border-t-2 border-navy">
          {facts.map(([label, value]) => <div key={label} className="border-b border-navy/20 py-3"><dt className="text-sm">{label}</dt><dd className="text-lg font-semibold">{value}</dd></div>)}
        </dl>
      </div>
    </>
  );
}
