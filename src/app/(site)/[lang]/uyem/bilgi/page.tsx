import { dateText } from '@/shared/members/labels';
import { devicesOf } from '@/shared/member-access/store';
import { fill } from '@/shared/messages/messages';
import { shell, siteLanguage } from '@/site/content';
import { newEmailStep, signOut, signOutEverywhere } from '@/site/member/actions';
import { Form, Send } from '@/site/member/form';
import { payloadClient, requireMember } from '@/site/member/session';

export async function generateMetadata() {
  const { texts, name } = await shell(await siteLanguage());
  return { title: `${texts.meAccount} | ${name}`, robots: { index: false } };
}

export default async function AccountPage() {
  const language = await siteLanguage();
  const me = await requireMember(language);
  const payload = await payloadClient();
  const [{ texts }, { email }, devices] = await Promise.all([
    shell(language),
    payload.findByID({ collection: 'members', id: me.member, depth: 0, select: { email: true } }),
    devicesOf(payload, me.member),
  ]);
  return (
    <>
      <h1 className="text-[clamp(38px,6vw,68px)]">{texts.meAccount}</h1>
      <div className="grid items-start gap-x-12 gap-y-9 md:grid-cols-2">
        <section className="grid gap-4">
          <h2 className="text-lg font-semibold">{texts.meEmail}</h2>
          <p><b className="font-semibold wrap-anywhere">{email}</b><br />{texts.meEmailText}</p>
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
