import Link from 'next/link';
import type { TypedUser } from 'payload';
import type { Application, ApplicationReference } from '@/payload-types';
import { Badge } from '@/portal/badge';
import { Form } from '@/portal/form';
import { ByHand } from '@/portal/messages/by-hand';
import { StatusBadge } from '@/portal/members/badges';
import { mayI, payloadClient } from '@/portal/session';
import type { FormState } from '@/portal/sign-in/actions';
import { REFERENCE_STATES } from '@/shared/collections/applications';
import { dateText, memberNumberText } from '@/shared/members/labels';
import { placeText } from '@/shared/members/places';
import { memberStatus } from '@/shared/members/status';
import { fullName, mayVouch, type Person, REASONS } from '@/shared/references/match';
import { allPeople, allReferences, matchOf, mayAccept, mayTakeOver } from '@/shared/references/references';
import { askAgainStep, askOtherStep, chooseStep, confirmStep, giveBackStep, takeOverStep } from './actions';

const TONES = { open: 'wait', asked: 'wait', confirmed: 'good', denied: 'stop', 'asked-other': 'wait' } as const;
const idOf = (value: number | { id: number } | null | undefined) => (typeof value === 'object' && value ? value.id : value) ?? 0;
const number = ({ memberNumber }: Person) => (memberNumber ? memberNumberText(memberNumber) : 'Numarası yok');

type Action = (state: FormState, form: FormData) => Promise<FormState>;
const Step = ({ id, action, button, children }: { id: number; action: Action; button: string; children?: React.ReactNode }) => <Form action={action} button={button} quiet><input type="hidden" name="id" value={id} />{children}</Form>;

/** Who vouches for this applicant (FB-13). `closed` shows it without buttons, as on the record of the member. */
export async function References({ application, me, closed }: { application: Application; me: TypedUser; closed?: boolean }) {
  const payload = await payloadClient();
  const mayEdit = !closed && (await mayI('members', 'edit'));
  const [all, people, { docs: users }] = await Promise.all([allReferences(payload, application.id), allPeople(payload), payload.find({ collection: 'board-users', pagination: false, depth: 0, select: { name: true } })]);
  const byId = new Map(people.map((person) => [person.id, person]));
  const user = (id: ApplicationReference['linkedBy']) => users.find((one) => one.id === idOf(id))?.name ?? 'Eski kullanıcı';
  const own = (me.collection === 'board-users' && byId.get(idOf(me.member))) || null;
  // Only who may send it gets to see a message that waits to be sent by hand, because it holds a personal link.
  const asked = mayEdit ? all.filter(({ state }) => state === 'asked') : [];
  const { docs: waiting } = asked.length
    ? await payload.find({ collection: 'sent-messages', where: { and: [{ status: { equals: 'by-hand' } }, { or: asked.map(({ id }) => ({ cause: { contains: `referenceRequest:${id}:` } })) }] }, pagination: false, depth: 0 })
    : { docs: [] };
  const [current, former] = [all.filter(({ replacedAt }) => !replacedAt), all.filter(({ replacedAt }) => replacedAt)];

  return (
    <section className="card">
      <h2>Referanslar</h2>
      <ul className="grid grid-cols-1">
        {current.map((reference) => {
          const { id, state } = reference;
          const member = byId.get(idOf(reference.member));
          const { candidates: found, why } = matchOf(reference, all, application, people);
          const candidates = state === 'open' ? found : [];
          const accepted = state === 'confirmed' && !member;
          const late = state.startsWith('asked') && !!reference.linkExpiresAt && new Date(reference.linkExpiresAt) < new Date();
          const message = !late && waiting.find(({ cause }) => cause.startsWith(`referenceRequest:${id}:`));
          const taken = !!reference.takenOverBy;
          return (
            <li key={id} className="grid grid-cols-1 gap-3 border-t border-line py-4 first:border-0 first:pt-0 last:pb-0">
              <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1.5 wrap-anywhere">
                <div>
                  <b className="block">{reference.name}</b>
                  <span className="text-sm text-muted">{reference.email ? <a href={`mailto:${reference.email}`}>{reference.email}</a> : <a href={`tel:${reference.phone}`}>{reference.phone}</a>} · adayın yazdığı</span>
                </div>
                {taken ? <Badge tone="good">Yönetici referans oldu</Badge>
                  : late ? <Badge tone="stop">Yanıt gelmedi</Badge>
                  : state === 'open' ? <Badge tone={why === 'choose' ? 'wait' : 'stop'}>{REASONS[why]}</Badge>
                  : accepted ? <Badge tone="good">Yönetim kabul etti</Badge>
                  : <Badge tone={TONES[state]}>{REFERENCE_STATES[state]}</Badge>}
              </div>
              {member && state !== 'asked-other' && (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                  <span>Bağlı üye: <Link className="font-semibold" href={`/uyeler/${member.id}`}>{fullName(member)}</Link>, {number(member)}</span>
                  {memberStatus(member) !== 'active' && <StatusBadge state={memberStatus(member)} />}
                </div>
              )}
              <p className="text-sm text-muted empty:hidden">
                {[
                  taken && `Yerine geçen: ${user(reference.takenOverBy)}, ${dateText(reference.answeredAt!)}`,
                  reference.linkedBy && `Eşleştiren: ${user(reference.linkedBy)}`,
                  reference.confirmedBy && `${accepted ? 'Üye kaydına bağlı değil. Kabul eden' : 'Elle doğrulayan'}: ${user(reference.confirmedBy)}, ${dateText(reference.answeredAt!)}`,
                  !taken && !reference.confirmedBy && reference.answeredAt && state !== 'asked-other' && `Yanıt: ${dateText(reference.answeredAt)}`,
                  state.startsWith('asked') && reference.linkExpiresAt && `Son yanıt günü: ${dateText(reference.linkExpiresAt)}`,
                ].filter(Boolean).join(' · ')}
              </p>
              {candidates.length > 0 && (
                <div className="grid gap-1 rounded-lg bg-back px-3.5 py-2.5">
                  <p className="text-sm">Ad veya iletişim bilgisi tam tutmuyor. Bu kişi mi?</p>
                  <ul>
                    {candidates.map((candidate) => (
                      <li key={candidate.id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-t border-line py-2.5 first:border-0">
                        <div className="wrap-anywhere"><Link className="font-semibold" href={`/uyeler/${candidate.id}`}>{fullName(candidate)}</Link><span className="block text-sm text-muted">{[number(candidate), placeText(candidate)].filter(Boolean).join(' · ')}</span></div>
                        {mayEdit && <Step id={id} action={chooseStep} button="Evet, bu kişi"><input type="hidden" name="member" value={candidate.id} /></Step>}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {message && <div><p className="text-sm">E-postası yok. Soruyu WhatsApp ile sen gönder veya üyeyi ara.</p><ByHand id={message.id} phone={message.phone} text={message.text ?? ''} /></div>}
              {mayEdit && state !== 'confirmed' && (
                <div className="flex flex-wrap items-start gap-2.5">
                  {state === 'asked' && <Step id={id} action={confirmStep} button="Telefonla doğruladım" />}
                  {(state === 'denied' || late) && state !== 'asked-other' && <Step id={id} action={askAgainStep} button="Yeniden sor" />}
                  <Step id={id} action={askOtherStep} button={state === 'asked-other' ? 'Bağlantıyı yeniden gönder' : 'Başka referans iste'} />
                  {mayAccept(reference, why) && (
                    <details className="w-full">
                      <summary>Üye kaydı olmadan kabul et</summary>
                      <div className="pt-1"><Step id={id} action={confirmStep} button="Eminim, referansı kabul et"><p className="text-sm text-muted">Bu kişi bir üye kaydına bağlanmaz ve ona soru gitmez. Kabul edenin adı burada görünür.</p></Step></div>
                    </details>
                  )}
                  {mayTakeOver(reference, all, application, own) && (
                    <details className="w-full">
                      <summary>Ben referans oluyorum</summary>
                      <div className="pt-1"><Step id={id} action={takeOverStep} button="Eminim, bu kişiyi tanıyorum"><p className="text-sm text-muted">Bu referansın yerine geçersin. Adayın yazdığı kişi görünmeye devam eder.</p></Step></div>
                    </details>
                  )}
                </div>
              )}
              {mayEdit && (taken || accepted) && <Step id={id} action={giveBackStep} button="Geri al" />}
            </li>
          );
        })}
      </ul>
      {mayEdit && current.some(({ state }) => state !== 'confirmed') && !(own && mayVouch(own)) && (
        <p className="border-t border-line pt-3.5 text-sm text-muted">
          {own ? 'Kendin referans olamazsın, çünkü üyeliğin aktif değil.' : <>Kendin referans olmak ister misin? Önce hesabın üye kaydına bağlanmalı. {(await mayI('system', 'edit')) ? <Link href="/sistem/kullanicilar">Kullanıcılar sayfasında bağla</Link> : 'Bunu bir yönetici yapabilir.'}</>}
        </p>
      )}
      {former.length > 0 && (
        <div className="border-t border-line pt-3.5 text-sm text-muted">
          <h3 className="font-semibold">Önceki referanslar</h3>
          <ul>{former.map(({ id, name, email, phone, replacedAt }) => <li key={id} className="wrap-anywhere">{name}, {email ?? phone} · {dateText(replacedAt!)} tarihinde değişti</li>)}</ul>
        </div>
      )}
    </section>
  );
}
