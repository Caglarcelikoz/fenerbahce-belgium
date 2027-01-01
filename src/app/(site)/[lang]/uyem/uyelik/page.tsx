import { dateText } from '@/shared/members/labels';
import { memberStatus } from '@/shared/members/status';
import { fill } from '@/shared/messages/messages';
import { paymentState } from '@/shared/payments/labels';
import { money } from '@/shared/payments/money';
import { toPay } from '@/shared/payments/to-pay';
import { STATUS_FIELDS } from '@/site/card/read';
import { memberTexts, shell, siteLanguage } from '@/site/content';
import { Renewal } from '@/site/member/renewal';
import { payloadClient, requireMember } from '@/site/member/session';

export async function generateMetadata() {
  const { texts, name } = await shell(await siteLanguage());
  return { title: `${texts.meStatus} | ${name}`, robots: { index: false } };
}

export default async function MembershipPage() {
  const language = await siteLanguage();
  const { member: id } = await requireMember(language);
  const payload = await payloadClient();
  const own = { where: { member: { equals: id } }, pagination: false, depth: 0 } as const;
  const [{ texts }, words, member, due, { docs: periods }, { docs: payments }] = await Promise.all([
    shell(language),
    memberTexts(language),
    payload.findByID({ collection: 'members', id, depth: 0, select: STATUS_FIELDS }),
    toPay(payload, id),
    payload.find({ collection: 'membership-periods', sort: '-startsOn', ...own }),
    payload.find({ collection: 'payments', sort: '-paidOn', ...own, select: { paidOn: true, dayUnknown: true, amount: true, support: true, method: true, period: true, reversedOn: true } }),
  ]);
  const note = { booked: '', open: words.msPart, reversed: words.msReversed };
  return (
    <>
      <h1 className="text-[clamp(38px,6vw,68px)]">{texts.meStatus}</h1>
      {(due?.state === 'pay' || due?.state === 'not-ready') && <Renewal member={id} validUntil={member.validUntil} lapsed={memberStatus(member) === 'lapsed'} texts={texts} language={language} />}
      <div className="grid items-start gap-x-12 gap-y-9 md:grid-cols-2">
        <section className="grid gap-3">
          <h2 className="text-lg font-semibold">{words.msPeriods}</h2>
          {periods.length === 0 ? <p>{words.msNoPeriods}</p> : (
            <ul className="border-t-2 border-navy text-lg tabular-nums">{periods.map(({ id: period, startsOn, endsOn }) => <li key={period} className="border-b border-navy/20 py-3">{dateText(startsOn)} – {dateText(endsOn)}</li>)}</ul>
          )}
        </section>
        <section className="grid gap-3">
          <h2 className="text-lg font-semibold">{words.msPayments}</h2>
          {payments.length === 0 ? <p>{words.msNoPayments}</p> : (
            <ul className="border-t-2 border-navy tabular-nums">
              {payments.map((payment) => {
                const state = paymentState(payment);
                return (
                  <li key={payment.id} className="flex items-start justify-between gap-4 border-b border-navy/20 py-3">
                    <div>
                      <p className="text-lg">{payment.dayUnknown ? payment.paidOn.slice(0, 4) : dateText(payment.paidOn)}</p>
                      <p className="text-sm">{[{ cash: words.msCash, bank: words.msBank, unknown: '' }[payment.method], note[state]].filter(Boolean).join(' · ')}</p>
                      {payment.support > 0 && state !== 'reversed' && <p className="text-sm">{fill(words.msSupport, { tutar: money(payment.support, language) })}</p>}
                    </div>
                    <b className={`text-lg font-semibold ${state === 'reversed' ? 'line-through' : ''}`}>{money(payment.amount, language)}</b>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
