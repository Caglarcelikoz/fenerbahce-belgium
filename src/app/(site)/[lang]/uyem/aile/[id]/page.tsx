import Link from 'next/link';
import { notFound } from 'next/navigation';
import { isParentOf } from '@/shared/family/family';
import { LANGUAGES } from '@/shared/languages/languages';
import { OWN_FIELDS } from '@/shared/members/own-data';
import { countriesIn, HOME_COUNTRY, PROVINCES_IN } from '@/shared/members/places';
import { Card, readCard } from '@/site/card/card';
import { applicationForm, memberTexts, shell, siteLanguage } from '@/site/content';
import { payloadClient, requireMember } from '@/site/member/session';
import { ContactForm } from '@/site/own/form';

export async function generateMetadata() {
  const language = await siteLanguage();
  const [{ name }, { faTitle }] = await Promise.all([shell(language), memberTexts(language)]);
  return { title: `${faTitle} | ${name}`, robots: { index: false } };
}

/** The card and the data of a child. Nobody else's: of a linked adult only the list shows something. */
export default async function ChildPage({ params }: { params: Promise<{ id: string }> }) {
  const [language, { id }] = [await siteLanguage(), await params];
  const { member: me } = await requireMember(language);
  const [payload, child] = [await payloadClient(), /^[1-9]\d{0,8}$/.test(id) ? Number(id) : 0];
  if (!child || !(await isParentOf(payload, me, child))) notFound();
  const [{ texts }, words, { texts: form }, read, { phone, country, address, postalCode, city, province, language: spoken }] = await Promise.all([
    shell(language), memberTexts(language), applicationForm(language), readCard(payload, child), payload.findByID({ collection: 'members', id: child, depth: 0, select: OWN_FIELDS }),
  ]);
  return (
    <>
      <p><Link className="inline-flex min-h-11 items-center font-semibold" href={`/${language}/uyem/aile`} prefetch={false}>← {words.faTitle}</Link></p>
      <h1 className="sr-only">{read.member.firstName} {read.member.lastName}</h1>
      <div className="grid items-start gap-x-12 gap-y-9 md:grid-cols-[minmax(0,420px)_minmax(0,1fr)]">
        <Card read={read} address={`/${language}/uyem/aile/${child}/durum`} texts={texts} card={words} />
        <section className="grid gap-4">
          <h2 className="text-lg font-semibold">{words.faContact}</h2>
          <ContactForm
            child={child} first={{ phone: phone ?? '', country: country ?? HOME_COUNTRY, address: address ?? '', postalCode: postalCode ?? '', city: city ?? '', province: province ?? '', language: spoken ?? language }} language={language} texts={form}
            words={{ language: words.owLanguage, save: words.owSave, saved: words.owSaved }} countries={countriesIn(language, country)} languages={Object.entries(LANGUAGES)} provinces={PROVINCES_IN[language]}
          />
        </section>
      </div>
    </>
  );
}
