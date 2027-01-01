import { cardCodeOf, cardLink } from '@/shared/card/code';
import { readAsData } from '@/shared/files/storage';
import { isLanguage, MAIN } from '@/shared/languages/languages';
import { memberNumberText } from '@/shared/members/labels';
import { qrOf } from '@/shared/qr';
import { offlineCard } from '@/site/card/offline';
import { photoOf } from '@/site/card/read';
import { memberTexts, shell } from '@/site/content';
import { currentMember, payloadClient } from '@/site/member/session';

/** The copy of the card that stays on the phone of whoever is signed in. */
export async function GET(_: Request, { params }: { params: Promise<{ lang: string }> }) {
  const me = await currentMember();
  if (!me) return new Response(null, { status: 401 });
  const [payload, { lang }] = [await payloadClient(), await params];
  const language = isLanguage(lang) ? lang : MAIN;
  const [{ colours }, texts, member, photo, code] = await Promise.all([
    shell(language),
    memberTexts(language),
    payload.findByID({ collection: 'members', id: me.member, depth: 0, select: { firstName: true, lastName: true, memberNumber: true } }),
    photoOf(payload, me.member),
    cardCodeOf(payload, me.member),
  ]);
  const page = offlineCard({
    language, texts, colours, name: `${member.firstName} ${member.lastName}`, number: member.memberNumber ? memberNumberText(member.memberNumber) : '',
    photo: photo && (await readAsData(photo.name)), qr: qrOf(cardLink(code)),
  });
  return new Response(page, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'private, no-store' } });
}
