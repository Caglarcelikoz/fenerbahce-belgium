import type { ActivationLink, Member } from '@/payload-types';
import { Form } from '@/portal/form';
import { payloadClient } from '@/portal/session';
import { Copy } from '@/shared/copy';
import { MAIN } from '@/shared/languages/languages';
import { addressOfLink, isOver, LINK_DAYS, linksOf, mayGetLink } from '@/shared/member-access/activation';
import { dateText } from '@/shared/members/labels';
import { write } from '@/shared/messages/send';
import { whatsappLink } from '@/shared/messages/whatsapp';
import { qrOf } from '@/shared/qr';
import { linkSentStep, makeLinkStep, withdrawLinkStep } from './actions';

export function Qr({ text, label, className }: { text: string; label: string; className: string }) {
  const { size, path } = qrOf(text);
  return <svg viewBox={`0 0 ${size} ${size}`} className={`bg-white ${className}`} shapeRendering="crispEdges" role="img" aria-label={label}><path d={path} fill="#000" /></svg>;
}

/** What goes to this member, in their own language. */
export async function linkMessage(member: Member, link: ActivationLink) {
  const address = addressOfLink(link, member.language);
  return { address, text: (await write(await payloadClient(), 'activation', member.language ?? MAIN, { ad: member.firstName, baglanti: address })).text };
}

/** For who may edit members: whoever holds the link can open the account. */
export async function AccountLink({ member }: { member: Member }) {
  if (member.accountStatus === 'active') return null;
  if (!mayGetLink(member)) return <p className="text-sm text-muted">{member.feeType === 'child' ? 'Çocukların hesabı olmaz.' : member.deactivatedOn ? 'Üyelikten çıkarılan biri hesap açamaz.' : 'Hesap bağlantısı, üye numarası verilince hazırlanabilir.'}</p>;
  const link = (await linksOf(await payloadClient(), [member.id])).get(member.id);
  const id = <input type="hidden" name="id" value={member.id} />;
  if (!link || isOver(link)) {
    return (
      <Form action={makeLinkStep} button="Hesap bağlantısı hazırla">
        {id}
        <p className="text-sm text-muted">{link ? 'Eski bağlantının süresi doldu. ' : ''}Üye bu kişisel bağlantıyla hesabını açar ve eksik bilgilerini kendisi tamamlar. Hiçbir şey kendiliğinden gönderilmez.</p>
      </Form>
    );
  }
  const { address, text } = await linkMessage(member, link);
  return (
    <div className="grid grid-cols-1 gap-3 rounded-lg bg-back p-3.5">
      <p className="text-sm">{dateText(link.expiresAt)} tarihine kadar geçerli. {link.sentAt ? `${dateText(link.sentAt)} tarihinde gönderildi.` : 'Henüz gönderilmedi.'} Hesap açılınca bağlantı kapanır.</p>
      <p className="text-sm whitespace-pre-wrap wrap-anywhere">{text}</p>
      <div className="flex flex-wrap items-start gap-2.5">
        <a className="button" href={whatsappLink(member.phone, text)} target="_blank" rel="noreferrer">WhatsApp’ta aç</a>
        <Copy text={text} label="Mesajı kopyala" done="Kopyalandı" about="Hesap mesajı" className="bg-white text-navy inset-ring-[1.5px] inset-ring-edge" />
        {!link.sentAt && <Form action={linkSentStep} button="Gönderdim" quiet>{id}</Form>}
      </div>
      {!member.phone && <p className="text-sm text-muted">Telefon numarası yok. WhatsApp kişiyi sana sorar. Ya da üye yanındaysa QR kodunu okutsun.</p>}
      <details>
        <summary>QR kodunu göster</summary>
        <Qr text={address} label="Hesap açma QR kodu" className="w-full max-w-60 rounded-lg" />
      </details>
      <details>
        <summary>Yenile veya geri al</summary>
        <div className="grid gap-3 pt-2">
          <p className="text-sm text-muted">Bağlantı yanlış kişiye gittiyse kullan. Eski bağlantı ve QR kodu hemen kapanır. Yenisi {LINK_DAYS} gün geçerlidir.</p>
          <div className="flex flex-wrap gap-2.5">
            <Form action={makeLinkStep} button="Yeni bağlantı" quiet>{id}<input type="hidden" name="anew" value="yes" /></Form>
            <Form action={withdrawLinkStep} button="Bağlantıyı geri al" quiet>{id}</Form>
          </div>
        </div>
      </details>
    </div>
  );
}
