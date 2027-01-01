import Link from 'next/link';
import { Qr } from '@/portal/members/account-link';
import { Print } from '@/portal/print';
import { payloadClient, requireLevel } from '@/portal/session';
import { addressOfLink, isOver, linksOf, mayGetLink } from '@/shared/member-access/activation';
import { dateText, memberNumberText } from '@/shared/members/labels';

export const metadata = { title: 'QR kodlarını yazdır' };

/** One slip per member, to cut out and hand over. Eight on a sheet of A4. */
export default async function PrintLinksPage() {
  await requireLevel('members', 'edit');
  const payload = await payloadClient();
  const [{ docs }, links] = await Promise.all([payload.find({ collection: 'members', where: { accountStatus: { not_equals: 'active' } }, sort: 'memberNumber', pagination: false, depth: 0 }), linksOf(payload)]);
  const slips = docs.filter(mayGetLink).flatMap((member) => {
    const link = links.get(member.id);
    return link && !isOver(link) ? [{ member, link }] : [];
  });
  return (
    <main className="mx-auto max-w-[190mm] bg-white p-4 text-black print:p-0">
      <div className="grid gap-3 pb-5 print:hidden">
        <p className="links"><Link href="/uyeler/hesaplar">← Hesap bağlantıları</Link></p>
        <h1>QR kodlarını yazdır</h1>
        <p>{slips.length} kişi. Her kod kişiye özeldir: yalnızca o üyeye ver ve kalan kâğıtları yok et.</p>
        {slips.length > 0 && <div><Print>Yazdır</Print></div>}
      </div>
      <ul className="grid grid-cols-1 sm:grid-cols-2 print:grid-cols-2">
        {slips.map(({ member, link }) => (
          <li key={member.id} className="flex h-[66mm] break-inside-avoid items-center gap-3 border border-dashed border-[#999] p-3">
            <Qr text={addressOfLink(link, member.language)} label={`QR kodu: ${member.firstName} ${member.lastName}`} className="w-[42mm] flex-none" />
            <div className="min-w-0 text-sm wrap-anywhere">
              <p className="text-base font-bold">{member.firstName} {member.lastName}</p>
              <p className="tabular-nums">{memberNumberText(member.memberNumber!)}</p>
              <p className="pt-2">Üye hesabını açmak için kodu telefonunla okut.</p>
              <p className="pt-1">{dateText(link.expiresAt)} tarihine kadar geçerli. Kişiye özeldir.</p>
            </div>
          </li>
        ))}
      </ul>
    </main>
  );
}
