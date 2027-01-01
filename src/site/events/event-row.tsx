import Link from 'next/link';
import { eventTime } from '@/shared/events/events';
import type { Language } from '@/shared/languages/languages';
import type { EventItem } from './read';

/** An event in a few words, for the news about it and for a list. */
export const EventRow = ({ event, language, href, children }: { event: EventItem; language: Language; /** Somewhere else than the event itself. */ href?: string; children?: React.ReactNode }) => (
  <div className="group relative grid gap-0.5 rounded-xl border-2 border-navy px-5 py-4 wrap-anywhere">
    <p className="text-sm"><time dateTime={event.startsAt}>{eventTime(event.startsAt, language)}</time> · {event.place}</p>
    <Link href={href ?? `/${language}${event.path}`} prefetch={false} className="font-display text-[28px]/[1.08] font-extrabold no-underline after:absolute after:inset-0 group-hover:underline" lang={event.language === language ? undefined : event.language}>{event.title}</Link>
    {children}
  </div>
);
