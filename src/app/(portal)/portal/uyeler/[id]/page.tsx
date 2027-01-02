import Link from 'next/link';
import { notFound } from 'next/navigation';
import { References } from '@/portal/applications/references';
import { Badge } from '@/portal/badge';
import { Facts } from '@/portal/facts';
import { Area } from '@/portal/field';
import { Form } from '@/portal/form';
import { deactivateStep, reactivateStep, renewCardStep } from '@/portal/members/actions';
import { AccountLink } from '@/portal/members/account-link';
import { AccountBadge, StatusBadge } from '@/portal/members/badges';
import { Family } from '@/portal/members/family';
import { MemberPayments } from '@/portal/payments/member-payments';
import { Identity } from '@/portal/private/identity';
import { Photo } from '@/portal/private/photo';
import { mayI, payloadClient, requireLevel } from '@/portal/session';
import { Top } from '@/portal/top';
import { LANGUAGES_IN_TURKISH } from '@/shared/languages/languages';
import { dateText, FEE_TYPES, GENDERS, memberNumberText } from '@/shared/members/labels';
import { addressText, countryName, HOME_COUNTRY, PROVINCES } from '@/shared/members/places';
import { memberStatus } from '@/shared/members/status';

// No name in the title of the tab: it stays behind in the history of the browser.
export const metadata = { title: 'Üye' };

const time = new Intl.DateTimeFormat('tr-TR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Europe/Brussels' });

export default async function MemberPage({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireLevel('members', 'view');
  const { id } = await params;
  if (!/^\d{1,9}$/.test(id)) notFound();
  const [payload, mayEdit, access] = [await payloadClient(), await mayI('members', 'edit'), { user: me, overrideAccess: false, depth: 0 } as const];
  const [member, { docs: periods }, { docs: [application] }] = await Promise.all([
    payload.findByID({ collection: 'members', id: Number(id), disableErrors: true, ...access }),
    payload.find({ collection: 'membership-periods', where: { member: { equals: Number(id) } }, sort: '-startsOn', pagination: false, ...access }),
    payload.find({ collection: 'applications', where: { member: { equals: Number(id) } }, sort: '-createdAt', limit: 1, ...access }),
  ]);
  if (!member) notFound();
  const state = memberStatus(member);
  const abroad = member.country && member.country !== HOME_COUNTRY;

  return (
    <>
      <Top current="/uyeler" />
      <main className="page">
        <p className="links"><Link href="/uyeler">← Üyeler</Link></p>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="wrap-anywhere">
            <h1>{member.firstName} {member.lastName}</h1>
            <p className="text-muted">{member.memberNumber ? memberNumberText(member.memberNumber) : 'İlk ödeme onaylanınca numara alır'}</p>
          </div>
          <StatusBadge state={state} />
        </div>
        <Photo owner={{ member: member.id }} person={member} mayEdit={mayEdit} />
        {member.deactivatedOn && <p className="card block"><b>{dateText(member.deactivatedOn)} tarihinde üyelikten çıkarıldı.</b> {member.deactivationReason}</p>}
        <div className="grid items-start gap-4.5 md:grid-cols-2">
          <section className="card">
            <header className="flex flex-wrap items-center justify-between gap-2"><h2>Kişisel bilgiler</h2>{mayEdit && <a className="inline-flex min-h-11 items-center text-sm" href={`/cms/collections/members/${member.id}`}>Düzenle</a>}</header>
            <Facts facts={[
              ['Telefon', member.phone && <a href={`tel:${member.phone.replace(/[^\d+]/g, '')}`}>{member.phone}</a>],
              ['E-posta', member.email && <a href={`mailto:${member.email}`}>{member.email}</a>],
              ['Doğum tarihi', member.birthDate && dateText(member.birthDate)],
              ['Cinsiyet', member.gender && GENDERS[member.gender]],
              ['Ülke', member.country && countryName(member.country)],
              ...(abroad ? [] : [['Bölge', member.province && PROVINCES[member.province]] as [string, string | null | undefined]]),
              ['Adres', addressText(member)],
              ['Dil', member.language && LANGUAGES_IN_TURKISH[member.language]],
              ['Meslek', member.occupation],
            ]} />
          </section>
          <div className="grid gap-4.5">
            <section className="card">
              <h2>Üyelik</h2>
              <Facts facts={[
                ['Aidat türü', FEE_TYPES[member.feeType]],
                ['Geçerlilik sonu', member.validUntil ? dateText(member.validUntil) : member.feeType === 'child' ? 'Aidattan muaf' : 'Henüz ödeme yok'],
                ['Kongre üyesi', member.congressMember ? `Evet${member.congressNumber ? `, ${member.congressNumber}` : ''}` : 'Hayır'],
                ['Üye kartı', <Badge key="card" tone={member.cardPrinted ? 'good' : 'wait'}>{member.cardPrinted ? 'Basıldı' : 'Basılmadı'}</Badge>],
              ]} />
              <div>
                <h3 className="text-sm font-semibold">Dönemler</h3>
                {periods.length === 0 ? <p className="text-sm text-muted">Henüz dönem yok.</p> : (
                  <ul className="text-sm tabular-nums">{periods.map((period) => <li key={period.id} className="border-t border-line py-2 first:border-0">{dateText(period.startsOn)} – {dateText(period.endsOn)}</li>)}</ul>
                )}
              </div>
              {mayEdit && (
                <details>
                  <summary>Yeni QR kodu ver</summary>
                  <div className="pt-2"><Form action={renewCardStep} button="Yeni kod ver" quiet>
                    <input type="hidden" name="id" value={member.id} />
                    <p className="text-sm text-muted">Kart kaybolduysa veya kodu başkasının eline geçtiyse kullan. Eski kod hemen geçersiz olur, basılı kart da artık okunmaz. Üyelik yenilenince buna gerek yoktur.</p>
                  </Form></div>
                </details>
              )}
            </section>
            <section className="card">
              <h2>Hesap</h2>
              <Facts facts={[
                ['Durum', <AccountBadge key="account" state={member.accountStatus} />],
                ['Açılış', member.accountActivatedAt ? dateText(member.accountActivatedAt) : 'Henüz açılmadı'],
                ['Son giriş', member.lastSignInAt ? time.format(new Date(member.lastSignInAt)) : 'Henüz giriş yapmadı'],
              ]} />
              <p className="text-sm text-muted">Hesabın üyelikle ilgisi yoktur: hesabı olmayan da tam üyedir.</p>
              {mayEdit && <AccountLink member={member} />}
            </section>
          </div>
        </div>
        <Family member={member} mayEdit={mayEdit} />
        {application && <References application={application} me={me} closed />}
        {(await mayI('payments', 'view')) && <MemberPayments member={member} me={me} />}
        {(await mayI('identity', 'view')) && <Identity owner={{ member: member.id }} />}
        <p className="card text-sm text-muted">Etkinlikler ve biletler bu sayfaya kendi bölümleri hazır olunca eklenecek.</p>
        {mayEdit && (
          <section className="card">
            {member.deactivatedOn ? (
              <Form action={reactivateStep} button="Üyeliğe geri al" quiet>
                <input type="hidden" name="id" value={member.id} />
                <p className="text-sm text-muted">Durumu yeniden son dönemine göre belirlenir.</p>
              </Form>
            ) : (
              <details>
                <summary>Üyelikten çıkar</summary>
                <div className="pt-2"><Form action={deactivateStep} button="Üyelikten çıkar">
                  <input type="hidden" name="id" value={member.id} />
                  <p className="text-sm text-muted">Bu, yönetimin bilinçli kararıdır. Hatırlatma almaz ve hesabına giremez. Numarası onda kalır. İstersen geri alabilirsin.</p>
                  <Area label="Neden" name="reason" maxLength={1000} required />
                </Form></div>
              </details>
            )}
          </section>
        )}
      </main>
    </>
  );
}
