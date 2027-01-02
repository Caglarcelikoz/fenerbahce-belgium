import type { Payload } from 'payload';
import { cardCodeOf, cardLink } from '@/shared/card/code';
import { memberNumberText } from '@/shared/members/labels';
import { qrOf } from '@/shared/qr';
import type { MemberTexts } from '@/shared/site-settings/member-texts';
import type { Texts } from '@/shared/site-settings/texts';
import { liveStatus, photoOf, STATUS_FIELDS } from './read';
import { Status } from './status';

/** What the card needs. Only for the member or a parent: the code of the card can be copied. */
export async function readCard(payload: Payload, id: number) {
  const [member, photo, code] = await Promise.all([
    payload.findByID({ collection: 'members', id, depth: 0, select: { ...STATUS_FIELDS, firstName: true, lastName: true, memberNumber: true } }),
    photoOf(payload, id),
    cardCodeOf(payload, id),
  ]);
  return { member, photo, first: liveStatus(member), qr: qrOf(cardLink(code)) };
}

type Props = { read: Awaited<ReturnType<typeof readCard>>; /** Where the open card asks for its status. */ address: string; texts: Texts; card: MemberTexts };

export function Card({ read: { member, photo, first, qr: { size, path } }, address, texts, card }: Props) {
  return (
    <section className="overflow-hidden rounded-2xl border-2 border-navy bg-white">
      <Status first={first} address={address} texts={{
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
  );
}
