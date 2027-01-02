import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { cardCodeOf, cardLink } from '@/shared/card/code';
import { cancelMoment, eventTime, mayCancel } from '@/shared/events/events';
import { registrationOf } from '@/shared/events/link';
import { holdOn } from '@/shared/family/family';
import { memberStatus } from '@/shared/members/status';
import { fill } from '@/shared/messages/messages';
import { eventReference } from '@/shared/payments/reference';
import { money } from '@/shared/payments/money';
import { qrOf } from '@/shared/qr';
import { eventTexts, shell, siteLanguage } from '@/site/content';
import { cancelRegistration } from '@/site/events/actions';
import { EventRow } from '@/site/events/event-row';
import { shownEvent } from '@/site/events/read';
import { Send } from '@/site/member/form';
import { currentMember, payloadClient } from '@/site/member/session';
import { TransferDetails } from '@/site/payments/transfer';

export const dynamic = 'force-dynamic'; // someone's own page, never kept

export async function generateMetadata(): Promise<Metadata> {
  const language = await siteLanguage();
  const [{ evMine }, { name }] = await Promise.all([eventTexts(language), shell(language)]);
  // The address is a secret: search engines and other sites must not learn it.
  return { title: `${evMine} | ${name}`, robots: { index: false, follow: false }, referrer: 'no-referrer' };
}

/** One registration: the code for the door, how to pay, and how to cancel. Of a member it shows the one fixed code, so it asks who is looking. */
export default async function RegistrationPage({ params }: { params: Promise<{ code: string }> }) {
  const [language, { code }, payload] = [await siteLanguage(), await params, await payloadClient()];
  const id = registrationOf(decodeURIComponent(code)) ?? notFound();
  const registration = (await payload.findByID({ collection: 'event-registrations', id, depth: 0, disableErrors: true })) ?? notFound();
  const member = registration.member as number | null | undefined;
  const hold = member ? await holdOn(payload, (await currentMember())?.member, registration) : 'own';
  if (!hold) redirect(`/${language}/giris`);
  const own = hold === 'own';

  const [texts, { texts: fixed }, event, account, person, { startsAt, cancelUntil }] = await Promise.all([
    eventTexts(language), shell(language), shownEvent(payload, registration.event, language, true), payload.findGlobal({ slug: 'payment-details', depth: 0 }),
    member ? payload.findByID({ collection: 'members', id: member, depth: 0, select: { validUntil: true, deactivatedOn: true, feeType: true } }) : null,
    payload.findByID({ collection: 'events', id: registration.event as number, depth: 0, select: { startsAt: true, cancelUntil: true } }),
  ]);
  if (!event) notFound();
  const { state, name, places, amount, paidOn } = registration;
  const moments = { startsAt, cancelUntil };
  // The card of someone whose membership ended is refused at the door, while this event may be open to everyone.
  const held = own && member && person && memberStatus(person) === 'active' ? await cardCodeOf(payload, member) : registration.code;
  const { size, path } = qrOf(cardLink(held));
  const reference = eventReference(id);
  return (
    <main id="content" className="row-start-3 px-side py-[clamp(28px,5vw,60px)]">
      <div className="mx-auto grid max-w-240 grid-cols-1 gap-7">
        <h1 className="text-[clamp(38px,6vw,68px)]">{{ registered: texts.evSent, waiting: texts.evWaiting, cancelled: texts.evCancelled }[state]}</h1>
        <EventRow event={event} language={language} />
        {state === 'waiting' && <p className="text-lg">{texts.evWaitingText}</p>}
        {state !== 'cancelled' && (
          <div className="grid items-start gap-x-12 gap-y-7 md:grid-cols-[minmax(0,360px)_minmax(0,1fr)]">
            {/* The fixed code of another adult is theirs alone. */}
            {state === 'registered' && (own ? (
              <figure className="overflow-hidden rounded-2xl border-2 border-navy text-center">
                <svg viewBox={`0 0 ${size} ${size}`} className="w-full bg-white" shapeRendering="crispEdges" role="img" aria-label={texts.evCode}><path d={path} fill="#000" /></svg>
                <figcaption className="grid gap-1 px-5 pb-5"><b className="font-display text-[32px]/none font-extrabold wrap-anywhere">{name}</b>{texts.evCode}</figcaption>
              </figure>
            ) : <p className="text-lg wrap-anywhere"><b className="block font-display text-[32px]/none font-extrabold">{name}</b>{texts.evFamilyText}</p>)}
            <div className="grid gap-6">
              <dl className="border-t-2 border-navy">
                {[[texts.evPeople, places], ...(amount ? [[texts.evPrice, money(amount, language)]] : [])].map(([label, value]) => <div key={label} className="border-b border-navy/20 py-3"><dt className="text-sm">{label}</dt><dd className="text-lg font-semibold">{value}</dd></div>)}
              </dl>
              {paidOn && <p className="text-lg font-semibold">{texts.evPaid}</p>}
              {mayCancel(moments) ? (
                <details>
                  <summary className="flex min-h-11 cursor-pointer items-center font-semibold underline underline-offset-4">{texts.evCancel}</summary>
                  <form action={cancelRegistration} className="grid justify-items-start gap-3 pt-2">
                    <input type="hidden" name="link" value={decodeURIComponent(code)} /><input type="hidden" name="lang" value={language} />
                    <p>{fill(texts.evCancelText, { tarih: eventTime(cancelMoment(moments), language) })} {amount > 0 && texts.evCancelPaid}</p>
                    <Send quiet wait={fixed.inWait}>{texts.evCancelSure}</Send>
                  </form>
                </details>
              ) : Date.parse(startsAt) > new Date().getTime() && <p>{texts.evTooLate}</p>}
            </div>
          </div>
        )}
        {state === 'registered' && amount > 0 && !paidOn && (
          <section className="grid gap-5 border-t-2 border-navy pt-6" aria-labelledby="pay">
            <h2 id="pay" className="font-display text-[36px]/none font-extrabold">{texts.evPay}</h2>
            {account.iban && account.accountName ? (
              <>
                <p className="max-w-[65ch] text-lg">{texts.evPayText}</p>
                <TransferDetails transfer={{ name: account.accountName, iban: account.iban, amount, reference }} buys={event.title} texts={fixed} language={language} />
              </>
            ) : <p className="text-lg">{texts.evPayLater}</p>}
          </section>
        )}
        {state === 'cancelled' && <p><Link className="button" href={`/${language}${event.path}`} prefetch={false}>{texts.evBack}</Link></p>}
      </div>
    </main>
  );
}
