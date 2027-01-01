import { LANGUAGES } from '@/shared/languages/languages';
import { dateText, type FeeType } from '@/shared/members/labels';
import { OWN_FIELDS } from '@/shared/members/own-data';
import { countriesIn, HOME_COUNTRY, PROVINCES_IN } from '@/shared/members/places';
import { devicesOf } from '@/shared/member-access/store';
import { fill } from '@/shared/messages/messages';
import { applicationForm, memberTexts, shell, siteLanguage } from '@/site/content';
import { newEmailStep, signOut, signOutEverywhere } from '@/site/member/actions';
import { Form, Send } from '@/site/member/form';
import { payloadClient, requireMember } from '@/site/member/session';
import { ContactForm } from '@/site/own/form';

export async function generateMetadata() {
  const { texts, name } = await shell(await siteLanguage());
  return { title: `${texts.meAccount} | ${name}`, robots: { index: false } };
}

export default async function AccountPage() {
  const language = await siteLanguage();
  const me = await requireMember(language);
  const payload = await payloadClient();
  const [{ texts, email: boardEmail }, words, { texts: form }, member, devices] = await Promise.all([
    shell(language),
    memberTexts(language),
    applicationForm(language),
    payload.findByID({ collection: 'members', id: me.member, depth: 0, select: { ...OWN_FIELDS, firstName: true, lastName: true, birthDate: true, feeType: true, memberNumber: true, email: true } }),
    devicesOf(payload, me.member),
  ]);
  const { phone, country, address, postalCode, city, province } = member;
  const fees: Record<FeeType, string> = { standard: words.msStandard, women: words.msWomen, youth: words.msYouth, board: words.msBoard, business: words.msBusiness, child: words.msChild };
  const facts = [
    [words.owName, `${member.firstName} ${member.lastName}`],
    ...(member.birthDate ? [[form.joBirthDate, dateText(member.birthDate)]] : []),
    [words.msFee, fees[member.feeType]],
  ];
  return (
    <>
      <h1 className="text-[clamp(38px,6vw,68px)]">{texts.meAccount}</h1>
      <div className="grid items-start gap-x-12 gap-y-9 md:grid-cols-2">
        <section className="grid gap-4">
          <h2 className="text-lg font-semibold">{words.owContact}</h2>
          <ContactForm
            first={{ phone: phone ?? '', country: country ?? HOME_COUNTRY, address: address ?? '', postalCode: postalCode ?? '', city: city ?? '', province: province ?? '', language: member.language ?? language }} language={language} texts={form}
            words={{ language: words.owLanguage, save: words.owSave, saved: words.owSaved }} countries={countriesIn(language, country)} languages={Object.entries(LANGUAGES)} provinces={PROVINCES_IN[language]}
          />
        </section>
        <section className="grid gap-4">
          <h2 className="text-lg font-semibold">{words.owData}</h2>
          <dl className="border-t-2 border-navy">
            {facts.map(([label, value]) => <div key={label} className="border-b border-navy/20 py-2.5"><dt className="text-sm">{label}</dt><dd className="text-lg font-semibold wrap-anywhere">{value}</dd></div>)}
          </dl>
          <p className="text-sm">{words.owBoard}{boardEmail && <> <a href={`mailto:${boardEmail}`}>{boardEmail}</a></>}</p>
        </section>
        <section className="grid gap-4">
          <h2 className="text-lg font-semibold">{texts.meEmail}</h2>
          <p><b className="font-semibold wrap-anywhere">{member.email}</b><br />{texts.meEmailText}</p>
          <Form action={newEmailStep} language={language} button={texts.meChange} wait={texts.inWait} email={{ label: texts.meNewEmail }} done={texts.meSent} errors={{ email: texts.inBadEmail, 'too-many': texts.inTooMany }} />
        </section>
        <section className="grid gap-4">
          <h2 className="text-lg font-semibold">{texts.meDevices}</h2>
          <ul className="border-t-2 border-navy">
            {devices.map(({ id, device, lastSeen }) => (
              <li key={id} className="flex flex-wrap items-center justify-between gap-3 border-b border-navy/20 py-3">
                <div>
                  <b className="font-semibold">{device || texts.meUnknownDevice}</b>{id === me.id && <span className="ml-2 rounded-md bg-yellow px-2 py-0.5 text-sm font-semibold">{texts.meThisDevice}</span>}
                  <p className="text-sm">{fill(texts.meLastSeen, { tarih: dateText(lastSeen) })}</p>
                </div>
                <form action={signOut}><input type="hidden" name="lang" value={language} /><input type="hidden" name="session" value={id} /><Send quiet wait={texts.inWait} label={`${texts.meOut}: ${device || texts.meUnknownDevice}`}>{texts.meOut}</Send></form>
              </li>
            ))}
          </ul>
          <form action={signOutEverywhere}><input type="hidden" name="lang" value={language} /><Send quiet wait={texts.inWait}>{texts.meOutAll}</Send></form>
        </section>
      </div>
    </>
  );
}
