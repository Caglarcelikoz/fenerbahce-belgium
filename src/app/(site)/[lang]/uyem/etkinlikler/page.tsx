import Link from 'next/link';
import { registrationPath } from '@/shared/events/link';
import { familyOf } from '@/shared/family/family';
import { eventTexts, shell, siteLanguage } from '@/site/content';
import { EventRow } from '@/site/events/event-row';
import { type EventItem, shownEvent } from '@/site/events/read';
import { payloadClient, requireMember } from '@/site/member/session';

export async function generateMetadata() {
  const language = await siteLanguage();
  const [{ name }, { evMine }] = await Promise.all([shell(language), eventTexts(language)]);
  return { title: `${evMine} | ${name}`, robots: { index: false } };
}

const SHOWN = 30;

export default async function MyEventsPage() {
  const language = await siteLanguage();
  const { member } = await requireMember(language);
  const payload = await payloadClient();
  const family = await familyOf(payload, member);
  const [children, adults] = (['child', 'adult'] as const).map((kind) => family.filter(({ as }) => as === kind).map(({ id }) => id));
  const [texts, { docs }] = await Promise.all([
    eventTexts(language),
    payload.find({ collection: 'event-registrations', where: { and: [{ or: [{ member: { in: [member, ...children] } }, { and: [{ registeredBy: { equals: member } }, { member: { in: adults } }] }] }, { state: { not_equals: 'cancelled' } }] }, sort: ['-event.startsAt', '-id'], limit: SHOWN, depth: 0 }),
  ]);
  const rows = (await Promise.all(docs.map(async ({ id, state, event, member: who, name }) => ({ id, state, /** Only of a family member. */ name: who === member ? null : name, event: await shownEvent(payload, event, language, true) })))).filter((row): row is typeof row & { event: EventItem } => !!row.event);
  const now = new Date().toISOString();
  const coming = rows.filter(({ event }) => event.startsAt > now).reverse();
  const past = rows.filter(({ event }) => event.startsAt <= now);
  const list = (shown: typeof rows) => <ul className="grid gap-3">{shown.map(({ id, state, event, name }) => <li key={id}><EventRow event={event} language={language} href={registrationPath(id, language)}>{name && <p className="font-semibold">{name}</p>}{state === 'waiting' && <p className="font-semibold">{texts.evWaiting}</p>}</EventRow></li>)}</ul>;
  return (
    <>
      <h1 className="text-[clamp(38px,6vw,68px)]">{texts.evMine}</h1>
      {coming.length ? list(coming) : !past.length && <p className="text-lg">{texts.evMineEmpty}</p>}
      <p><Link className="button bg-yellow text-navy hover:underline" href={`/${language}/etkinlikler`} prefetch={false}>{texts.evAll}</Link></p>
      {past.length > 0 && <section className="grid gap-4" aria-labelledby="past"><h2 id="past" className="font-display text-[32px]/none font-extrabold">{texts.evPast}</h2>{list(past)}</section>}
    </>
  );
}
