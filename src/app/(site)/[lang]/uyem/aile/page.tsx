import Link from 'next/link';
import { asksFor, familyOf } from '@/shared/family/family';
import { memberNumberText } from '@/shared/members/labels';
import { fill } from '@/shared/messages/messages';
import { payCode } from '@/shared/payments/pay-link';
import { toPay } from '@/shared/payments/to-pay';
import { liveStatus, photoOf } from '@/site/card/read';
import { applicationForm, memberTexts, shell, siteLanguage } from '@/site/content';
import { answerFamily, leaveFamily } from '@/site/family/actions';
import { AskForm } from '@/site/family/form';
import { Send } from '@/site/member/form';
import { payloadClient, requireMember } from '@/site/member/session';

export async function generateMetadata() {
  const language = await siteLanguage();
  const [{ name }, { faTitle }] = await Promise.all([shell(language), memberTexts(language)]);
  return { title: `${faTitle} | ${name}`, robots: { index: false } };
}

const TAG = 'inline-flex items-center rounded-md px-2 py-0.5 text-sm font-semibold';
const LOOK = { active: 'bg-green text-white', lapsed: 'bg-red text-white', deactivated: 'bg-red text-white', 'awaiting-payment': 'bg-yellow' };
const HEADING = 'font-display text-[32px]/none font-extrabold';

export default async function FamilyPage() {
  const language = await siteLanguage();
  const { member: me } = await requireMember(language);
  const payload = await payloadClient();
  const [{ texts }, words, { texts: form }, asks, family] = await Promise.all([shell(language), memberTexts(language), applicationForm(language), asksFor(payload, me), familyOf(payload, me)]);
  // Only what linked adults may see of each other goes on to the page (F4).
  const people = await Promise.all(family.map(async (person) => {
    const [photo, due] = await Promise.all([photoOf(payload, person.id), toPay(payload, person.id)]);
    return { id: person.id, link: person.link, child: person.as === 'child', name: `${person.firstName} ${person.lastName}`, letters: (person.firstName[0] ?? '') + (person.lastName[0] ?? ''), number: person.memberNumber, photo, ...liveStatus(person), pays: due?.state === 'pay' || due?.state === 'not-ready' };
  }));
  const states = { active: texts.meActive, lapsed: texts.meLapsed, deactivated: texts.meLapsed, 'awaiting-payment': texts.meAwaiting };
  return (
    <>
      <h1 className="text-[clamp(38px,6vw,68px)]">{words.faTitle}</h1>
      {asks.map(({ id, name }) => (
        <section key={id} className="grid gap-3 rounded-xl bg-yellow px-5 py-4 wrap-anywhere">
          <h2 className="text-lg font-semibold">{fill(words.faAsks, { ad: name })}</h2>
          <p>{words.faAsksText}</p>
          <div className="flex flex-wrap gap-3">
            {(['yes', 'no'] as const).map((answer) => (
              <form key={answer} action={answerFamily}><input type="hidden" name="link" value={id} /><input type="hidden" name="answer" value={answer} /><Send quiet={answer === 'no'} wait={texts.inWait}>{answer === 'yes' ? words.faYes : words.faNo}</Send></form>
            ))}
          </div>
        </section>
      ))}
      {people.length === 0 ? <p className="text-lg">{words.faEmpty}</p> : (
        <ul className="grid gap-4 md:grid-cols-2">
          {people.map((person) => (
            <li key={person.id} className="grid content-start gap-4 rounded-2xl border-2 border-navy p-5">
              <div className="flex gap-4">
                {person.photo
                  // eslint-disable-next-line @next/next/no-img-element -- private: it may never pass through the image cache
                  ? <img className="h-24 w-18 flex-none rounded-lg bg-soft object-cover" src={person.photo.link} alt="" width={72} height={96} />
                  : <span className="grid h-24 w-18 flex-none place-items-center rounded-lg bg-navy font-display text-[30px] font-extrabold text-yellow" aria-hidden>{person.letters}</span>}
                <div className="grid min-w-0 content-start justify-items-start gap-1.5">
                  <h2 className="font-display text-[28px]/none font-extrabold wrap-anywhere">{person.name}</h2>
                  <p className="font-semibold tabular-nums">{person.number ? memberNumberText(person.number) : texts.meNoNumber}</p>
                  <p className="flex flex-wrap gap-1.5"><span className={`${TAG} ${LOOK[person.state]}`}>{states[person.state]}</span>{person.child && <span className={`${TAG} bg-soft`}>{words.faChild}</span>}</p>
                  {person.until && <p className="text-sm">{fill(person.state === 'active' ? words.caUntil : words.caEnded, { tarih: person.until })}</p>}
                </div>
              </div>
              {(person.child || person.pays) && (
                <p className="flex flex-wrap gap-3">
                  {person.child && <Link className="button" href={`/${language}/uyem/aile/${person.id}`} prefetch={false} aria-label={`${words.faCard}: ${person.name}`}>{words.faCard}</Link>}
                  {person.pays && <Link className="button" href={`/${language}/odeme/${payCode(person.id)}`} prefetch={false} aria-label={`${words.faPay}: ${person.name}`}>{words.faPay}</Link>}
                </p>
              )}
              {!person.child && (
                <details>
                  <summary className="flex min-h-11 cursor-pointer items-center font-semibold underline underline-offset-4">{words.faLeave}</summary>
                  <form action={leaveFamily} className="grid justify-items-start gap-3 pt-1"><input type="hidden" name="link" value={person.link} /><p>{words.faLeaveText}</p><Send quiet wait={texts.inWait} label={`${words.faLeaveSure}: ${person.name}`}>{words.faLeaveSure}</Send></form>
                </details>
              )}
            </li>
          ))}
        </ul>
      )}
      <section className="grid max-w-[66ch] gap-4 border-t-2 border-navy pt-6">
        <h2 className={HEADING}>{words.faAdd}</h2>
        <p className="text-lg">{words.faAddText}</p>
        <AskForm words={{ number: words.faNumber, surname: words.faSurname, send: words.faSend, wait: texts.inWait, sent: words.faSent, tooMany: words.faTooMany, required: form.joRequired, failed: form.joFailed }} />
      </section>
    </>
  );
}
