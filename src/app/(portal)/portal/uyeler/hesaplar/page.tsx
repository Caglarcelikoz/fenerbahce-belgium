import Link from 'next/link';
import { Form } from '@/portal/form';
import { linkMessage } from '@/portal/members/account-link';
import { linkSentStep, makeAllLinksStep } from '@/portal/members/actions';
import { payloadClient, requireLevel } from '@/portal/session';
import { Top } from '@/portal/top';
import { isOver, LINK_DAYS, linksOf, mayGetLink } from '@/shared/member-access/activation';
import { dateText, memberNumberText } from '@/shared/members/labels';
import { whatsappLink } from '@/shared/messages/whatsapp';

export const metadata = { title: 'Hesap bağlantıları' };

/** Everyone who still has to open an account, and how far that is. */
export default async function AccountLinksPage() {
  await requireLevel('members', 'edit');
  const payload = await payloadClient();
  const [{ docs }, links] = await Promise.all([payload.find({ collection: 'members', where: { accountStatus: { not_equals: 'active' } }, sort: 'memberNumber', pagination: false, depth: 0 }), linksOf(payload)]);
  const rows = await Promise.all(docs.filter(mayGetLink).map(async (member) => {
    const found = links.get(member.id);
    const link = found && !isOver(found) ? found : undefined;
    return { member, link, over: !!found && !link, text: link && (await linkMessage(member, link)).text };
  }));
  const without = rows.filter(({ link }) => !link).length;
  const sent = rows.filter(({ link }) => link?.sentAt).length;
  // First who still needs something from the board.
  const order = rows.toSorted((a, b) => Number(!!a.link?.sentAt) - Number(!!b.link?.sentAt));
  return (
    <>
      <Top current="/uyeler" />
      <main className="page">
        <p className="links"><Link href="/uyeler">← Üyeler</Link></p>
        <div>
          <h1>Hesap bağlantıları</h1>
          <p className="text-sm text-muted">Hesabı açılmamış {rows.length} üye: {without} bağlantısız, {rows.length - without - sent} gönderilmeyi bekliyor, {sent} gönderildi.</p>
        </div>
        {rows.length > 0 && (
          <section className="card">
            <p>Her üyenin kendi bağlantısı vardır. WhatsApp ile gönder veya QR kodunu yazdırıp elden ver. Üye e-posta adresini onaylar ve eksik bilgilerini tamamlar. Bağlantı {LINK_DAYS} gün, hesap açılana kadar çalışır.</p>
            <div className="flex flex-wrap items-start gap-2.5">
              {without > 0 && <Form action={makeAllLinksStep} button={`${without} üye için bağlantı hazırla`} />}
              {without < rows.length && <Link className="button bg-white text-navy inset-ring-[1.5px] inset-ring-edge" href="/uyeler/hesaplar/yazdir" prefetch={false}>QR kodlarını yazdır</Link>}
            </div>
          </section>
        )}
        {rows.length === 0 ? <p className="card">Numarası olan bütün üyeler hesabını açtı.</p> : (
          <ul className="card gap-0 py-2">
            {order.map(({ member, link, over, text }) => (
              <li key={member.id} className="grid gap-x-3.5 gap-y-2 border-t border-line py-3 wrap-anywhere first:border-0 sm:grid-cols-[90px_minmax(0,1fr)_auto] sm:items-center">
                <span className="text-sm text-muted tabular-nums">{memberNumberText(member.memberNumber!)}</span>
                <div>
                  <Link className="inline-flex min-h-6 items-center font-semibold" href={`/uyeler/${member.id}`} prefetch={false}>{member.firstName} {member.lastName}</Link>
                  <span className="block text-sm text-muted">{[link ? (link.sentAt ? `${dateText(link.sentAt)} tarihinde gönderildi` : 'Gönderilmeyi bekliyor') : over ? 'Bağlantının süresi doldu' : 'Bağlantı yok', !member.phone && 'telefon yok'].filter(Boolean).join(' · ')}</span>
                </div>
                {text && member.phone && (
                  <div className="flex flex-wrap items-start gap-2 sm:justify-end">
                    <a className="button" href={whatsappLink(member.phone, text)} target="_blank" rel="noreferrer" aria-label={`WhatsApp’ta aç: ${member.firstName} ${member.lastName}`}>WhatsApp</a>
                    {!link!.sentAt && <Form action={linkSentStep} button="Gönderdim" quiet><input type="hidden" name="id" value={member.id} /></Form>}
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </main>
    </>
  );
}
