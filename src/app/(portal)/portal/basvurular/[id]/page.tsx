import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Facts } from '@/portal/facts';
import { Identity } from '@/portal/private/identity';
import { Photo } from '@/portal/private/photo';
import { mayI, payloadClient, requireLevel } from '@/portal/session';
import { Top } from '@/portal/top';
import { ageOn } from '@/shared/applications/read';
import { LANGUAGES_IN_TURKISH } from '@/shared/languages/languages';
import { dateText, GENDERS } from '@/shared/members/labels';
import { today } from '@/shared/members/periods';
import { addressText, countryName, HOME_COUNTRY, PROVINCES } from '@/shared/members/places';
import { dayInBelgium } from '@/shared/members/status';

// No name in the title of the tab: it stays behind in the history of the browser.
export const metadata = { title: 'Başvuru' };

const phoneLink = (phone: string) => <a href={`tel:${phone}`}>{phone}</a>;
const mailLink = (email: string) => <a href={`mailto:${email}`}>{email}</a>;

export default async function ApplicationPage({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireLevel('members', 'view');
  const { id } = await params;
  if (!/^\d{1,9}$/.test(id)) notFound();
  const found = await (await payloadClient()).findByID({ collection: 'applications', id: Number(id), depth: 0, disableErrors: true, user: me, overrideAccess: false });
  if (!found) notFound();
  const owner = { application: found.id };

  return (
    <>
      <Top current="/basvurular" />
      <main className="page">
        <p className="links"><Link href="/basvurular">← Başvurular</Link></p>
        <div className="wrap-anywhere">
          <h1>{found.firstName} {found.lastName}</h1>
          <p className="text-muted">{dateText(found.createdAt)} tarihinde başvurdu</p>
        </div>
        <Photo owner={owner} person={found} mayEdit={await mayI('members', 'edit')} />
        <div className="grid items-start gap-4.5 md:grid-cols-2">
          <section className="card">
            <h2>Kişisel bilgiler</h2>
            <Facts facts={[
              ['Telefon', phoneLink(found.phone)],
              ['E-posta', mailLink(found.email)],
              ['Doğum tarihi', `${dateText(found.birthDate)} (${ageOn(dayInBelgium(found.birthDate), today())} yaşında)`],
              ['Cinsiyet', GENDERS[found.gender]],
              ['Ülke', countryName(found.country)],
              ...(found.country === HOME_COUNTRY ? [['Bölge', found.province && PROVINCES[found.province]] as [string, string | null | undefined]] : []),
              ['Adres', addressText(found)],
              ['Dil', LANGUAGES_IN_TURKISH[found.language]],
              ['Meslek', found.occupation],
              ['Kongre üyesi numarası', found.congressNumber || 'Yazmadı'],
            ]} />
          </section>
          <div className="grid gap-4.5">
            <section className="card">
              <h2>Referanslar</h2>
              <Facts facts={found.references.map((reference) => [reference.name, reference.email ? mailLink(reference.email) : reference.phone && phoneLink(reference.phone)])} />
              <p className="text-sm text-muted">Adayın yazdığı gibi. Üyelerle eşleştirme sonraki adımda eklenecek.</p>
            </section>
            {!!found.answers?.length && (
              <section className="card">
                <h2>Ek sorular</h2>
                <Facts facts={found.answers.map(({ question, answer }) => [question, <span key={question} className="whitespace-pre-line">{answer}</span>])} />
              </section>
            )}
            <section className="card">
              <h2>Onaylar</h2>
              <Facts facts={[['Kabul edilen tüzük', found.bylawsVersion], ['Gizlilik metni', 'Kabul etti']]} />
            </section>
          </div>
        </div>
        {(await mayI('identity', 'view')) && <Identity owner={owner} />}
        <p className="card text-sm text-muted">Onaylama ve reddetme bu sayfaya sonraki adımda eklenecek.</p>
      </main>
    </>
  );
}
