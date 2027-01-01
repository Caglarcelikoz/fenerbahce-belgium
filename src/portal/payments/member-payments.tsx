import type { TypedUser } from 'payload';
import type { Member } from '@/payload-types';
import { Form } from '@/portal/form';
import { mayI, payloadClient } from '@/portal/session';
import { Copy } from '@/shared/copy';
import { dateText, FEE_TYPES } from '@/shared/members/labels';
import { today } from '@/shared/members/periods';
import { dayInBelgium, memberStatus } from '@/shared/members/status';
import { dueState } from '@/shared/payments/due';
import { euro, SAVED_METHODS, paymentState } from '@/shared/payments/labels';
import { payLink } from '@/shared/payments/pay-link';
import { feeReference } from '@/shared/payments/reference';
import { feeOn, minus } from '@/shared/payments/rules';
import { reverseStep } from './actions';
import { PaymentBadge } from './badge';
import { PayForm } from './pay-form';
import { feeYears } from './rows';

/** On the member record, for whoever may see payments. */
export async function MemberPayments({ member, me }: { member: Member; me: TypedUser }) {
  const payload = await payloadClient();
  const [mayEdit, years, { docs: payments }, { docs: periods }] = await Promise.all([
    mayI('payments', 'edit'), feeYears(),
    payload.find({ collection: 'payments', where: { member: { equals: member.id } }, sort: ['-paidOn', '-id'], pagination: false, depth: 0, user: me, overrideAccess: false }),
    payload.find({ collection: 'membership-periods', where: { member: { equals: member.id } }, pagination: false, depth: 0 }),
  ]);
  // Whoever sees a payment may know who confirmed it: only the name.
  const ids = [...new Set(payments.flatMap((payment) => [payment.confirmedBy, payment.reversedBy]).filter((id): id is number => typeof id === 'number'))];
  const { docs: users } = ids.length ? await payload.find({ collection: 'board-users', where: { id: { in: ids } }, pagination: false, depth: 0, select: { name: true } }) : { docs: [] };
  const nameOf = (id: unknown) => users.find((user) => user.id === id)?.name;

  const standing = payments.filter((payment) => !payment.reversedOn);
  const asDays = ({ amount, expected, paidOn, confirmedOn }: (typeof payments)[number]) => ({ amount, expected, paidOn: dayInBelgium(paidOn), confirmedOn: dayInBelgium(confirmedOn) });
  const open = standing.filter((payment) => !payment.period).sort((a, b) => a.id - b.id).map(asDays);
  const fee = feeOn(years, member.feeType, today());
  const mayPay = member.feeType !== 'child' && !member.deactivatedOn;
  const hasToPay = open.length > 0 || !!dueState({ ...member, state: memberStatus(member) });
  const [reference, link] = [feeReference(member.id, periods.length + 1), payLink(member.id, member.language)];

  return (
    <section className="card scroll-mt-4" id="odemeler">
      <header>
        <h2>Ödemeler</h2>
        <p className="text-sm text-muted">{member.feeType === 'child' ? 'Çocuk üyeler aidattan muaftır.' : `${FEE_TYPES[member.feeType]} aidat: ${fee === null ? 'bu yıl için tutar girilmemiş' : euro(fee)}.`}</p>
      </header>
      {mayEdit && mayPay && (
        <PayForm id={member.id} feeType={member.feeType} years={years} validUntil={member.validUntil ? dayInBelgium(member.validUntil) : null} open={open} today={today()}
          known={standing.map(asDays)} reversed={member.validUntil ? [] : payments.filter((payment) => payment.reversedOn).map((payment) => dayInBelgium(payment.confirmedOn))}
          startOpen={hasToPay} />
      )}
      {mayPay && hasToPay && (
        <div className="grid gap-2 text-sm">
          <p>Ödeme açıklaması: <b className="whitespace-nowrap tabular-nums">{reference}</b></p>
          <p className="flex flex-wrap items-center gap-x-4.5 gap-y-2">
            <a className="inline-flex min-h-11 items-center" href={link} target="_blank" rel="noreferrer">Üyenin ödeme sayfası</a>
            <Copy text={link} label="Bağlantıyı kopyala" done="Kopyalandı" about="Üyenin ödeme sayfası" className="min-h-11 bg-white text-sm text-navy inset-ring-[1.5px] inset-ring-edge" />
          </p>
          <p className="text-muted">Bu bağlantı kişiye özeldir. Üyeye gönderirsen tutarı, hesap numarasını ve QR kodunu görür.</p>
        </div>
      )}
      {payments.length === 0 ? <p className="text-sm text-muted">Henüz ödeme yok.</p> : (
        <ul>
          {payments.map((payment) => {
            const state = paymentState(payment);
            const period = periods.find(({ id }) => id === payment.period);
            return (
              <li key={payment.id} className="grid gap-1 border-t border-line py-3 wrap-anywhere first:border-0">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="tabular-nums"><b className={state === 'reversed' ? 'line-through' : undefined}>{euro(payment.amount)}</b> · {payment.dayUnknown ? `${payment.paidOn.slice(0, 4)}, tarih yok` : dateText(payment.paidOn)} · {SAVED_METHODS[payment.method]}</span>
                  <PaymentBadge state={state} />
                </div>
                <span className="text-sm text-muted">
                  {[
                    period && `${dateText(period.startsOn)} – ${dateText(period.endsOn)} dönemi`,
                    payment.support > 0 && `${euro(minus(payment.amount, payment.support))} aidat, ${euro(payment.support)} destek`,
                    nameOf(payment.confirmedBy) && `${nameOf(payment.confirmedBy)} girdi, ${dateText(payment.createdAt)}`,
                  ].filter(Boolean).join(' · ')}
                </span>
                {payment.reversedOn && <p className="text-sm"><b>{dateText(payment.reversedOn)} tarihinde geri alındı{nameOf(payment.reversedBy) && ` (${nameOf(payment.reversedBy)})`}.</b> {payment.reversalReason}</p>}
                {mayEdit && !payment.reversedOn && (
                  <details>
                    <summary>Geri al</summary>
                    <div className="pt-2"><Form action={reverseStep} button="Ödemeyi geri al">
                      <input type="hidden" name="id" value={payment.id} />
                      <p className="text-sm text-muted">Yanlış girilen bir ödeme için. Kayıt, nedeniyle birlikte görünür kalır. Üyelik dönemi ve durum yeniden hesaplanır; üye numarası değişmez.</p>
                      <label>Neden<textarea name="reason" className="min-h-24 w-full rounded-[10px] border border-edge bg-white px-3.5 py-2 text-base/normal font-normal" maxLength={1000} required /></label>
                    </Form></div>
                  </details>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
