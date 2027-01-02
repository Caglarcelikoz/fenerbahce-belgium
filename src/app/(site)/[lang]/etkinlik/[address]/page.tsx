import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, permanentRedirect } from 'next/navigation';
import { env } from '@/shared/env';
import { freePlaces } from '@/shared/events/events';
import { registrationPath } from '@/shared/events/link';
import { ownRegistration, seatsOf, takesRegistrations } from '@/shared/events/registrations';
import { familyOf } from '@/shared/family/family';
import { memberStatus } from '@/shared/members/status';
import { fill } from '@/shared/messages/messages';
import { newsIdOf } from '@/shared/news/news';
import { payCode } from '@/shared/payments/pay-link';
import { applicationForm, contentTexts, eventTexts, shell, siteLanguage } from '@/site/content';
import { EventArticle } from '@/site/events/article';
import { JoinForm } from '@/site/events/form';
import { eventPage } from '@/site/events/read';
import { currentMember, payloadClient } from '@/site/member/session';
import { pageMetadata } from '@/site/metadata';
import { Notice } from '@/site/notice';

type Props = { params: Promise<{ address: string }> };

async function find({ params }: Props) {
  const [language, { address }] = [await siteLanguage(), await params];
  const id = newsIdOf(address);
  const event = (id && (await eventPage(language, id))) || notFound();
  return { language, address, event };
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { language, event } = await find(props);
  const { photo } = event;
  return pageMetadata({
    path: event.path, language, languages: event.languages, title: event.title, description: event.description, siteName: (await shell(language)).name,
    image: photo ? { url: photo.src, width: Math.min(photo.width, 960), height: Math.round(photo.height * Math.min(1, 960 / photo.width)), alt: photo.alt } : undefined,
  });
}

const HEADING = 'font-display text-[36px]/none font-extrabold';

export default async function EventPage(props: Props) {
  const { language, address, event } = await find(props);
  if (`/etkinlik/${address}` !== event.path) permanentRedirect(`/${language}${event.path}`);
  const [payload, me] = [await payloadClient(), await currentMember()];
  // How full it is and who is looking are never kept.
  const [texts, content, { texts: fixed }, form, seats, member, mine, family] = await Promise.all([
    eventTexts(language), contentTexts(language), shell(language), applicationForm(language), seatsOf(payload, event.id),
    me && payload.findByID({ collection: 'members', id: me.member, depth: 0, select: { firstName: true, lastName: true, validUntil: true, deactivatedOn: true, feeType: true } }),
    me && ownRegistration(payload, event.id, { member: me.member }),
    me ? familyOf(payload, me.member) : [],
  ]);
  const free = freePlaces({ capacity: event.capacity, ...seats });
  const open = takesRegistrations(event);
  const active = !!member && memberStatus(member) === 'active';
  const mayJoin = open && !mine && (!event.membersOnly || active);
  // Who of them is on the list already is not said: linked adults do not see what the other one does (F4).
  const relatives = family.map((person) => ({ id: person.id, name: `${person.firstName} ${person.lastName}`, may: !event.membersOnly || memberStatus(person) === 'active' }));
  const mayBring = open && relatives.some(({ may }) => may);
  const send = free === 0 ? texts.evJoinWaiting : texts.evJoin;
  const signIn = <Link className="inline-flex min-h-11 items-center font-semibold" href={`/${language}/giris`} prefetch={false}>{texts.evSignIn}</Link>;
  const joinForm = (self: boolean) => (
    <JoinForm event={event.id} language={language} guest={!member} self={self} family={mayBring ? relatives : []} perPerson={event.perPerson} questions={event.questions} texts={form.texts} privacyPage={form.privacyPage} words={{
      places: texts.evPlaces, name: texts.evName, email: texts.evEmail, emailHint: texts.evEmailHint, privacy: texts.evPrivacy, send, over: texts.evOver, tooMany: texts.evTooMany, notActive: event.membersOnly ? texts.evNotActive : texts.evOver,
      sent: texts.evSent, sentText: texts.evSentText, waiting: texts.evWaiting, waitingText: texts.evWaitingText,
      guests: texts.evGuests, family: texts.evFamily, familyText: texts.evFamilyText, familyPick: texts.evFamilyPick, inactive: texts.evInactive,
    }} />
  );
  const bring = mayBring && <><h3 className="font-display text-[28px]/none font-extrabold">{texts.evFamilyAdd}</h3>{joinForm(false)}</>;
  return (
    <main id="content" className="row-start-3">
      {event.language !== language && <Notice>{fixed.notTranslated}</Notice>}
      <EventArticle event={event} free={free} texts={texts} content={content} language={language} join={mayJoin ? send : undefined} link={new URL(`/${language}${event.path}`, env.siteUrl).href}>
        {(event.registration || mine) && (
          <section id="kayit" className="grid max-w-[66ch] scroll-mt-6 gap-5 border-t-2 border-navy pt-6">
            {mine ? (
              <>
                <h2 className={HEADING}>{mine.state === 'waiting' ? texts.evWaiting : texts.evSent}</h2>
                <Link className="button min-h-13 justify-self-start text-lg max-sm:w-full" href={registrationPath(mine.id, language)} prefetch={false}>{texts.evOpen}</Link>
                {bring}
              </>
            ) : !open ? <p className="text-lg">{texts.evOver}</p> : event.membersOnly && !active ? (
              <>
                <h2 className={HEADING}>{texts.evMembers}</h2>
                <p className="text-lg">{member ? texts.evNotActive : texts.evMembersText}</p>
                <Link className="button min-h-13 justify-self-start text-lg max-sm:w-full" href={me ? `/${language}/odeme/${payCode(me.member)}` : `/${language}/giris`} prefetch={false}>{me ? fixed.mePay : texts.evSignIn}</Link>
                {bring}
              </>
            ) : (
              <>
                <h2 className={HEADING}>{send}</h2>
                {free === 0 && <p className="text-lg">{texts.evFullText}</p>}
                {member ? <p className="text-lg">{fill(texts.evAs, { ad: `${member.firstName} ${member.lastName}` })}</p> : <p className="text-lg">{texts.evSignInFirst} {signIn}</p>}
                {joinForm(true)}
              </>
            )}
          </section>
        )}
      </EventArticle>
    </main>
  );
}
