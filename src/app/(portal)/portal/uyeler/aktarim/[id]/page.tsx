import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Badge } from '@/portal/badge';
import { Form } from '@/portal/form';
import { mayI, payloadClient, requireLevel } from '@/portal/session';
import { Top } from '@/portal/top';
import { returnStep, skipStep } from '@/portal/waiting/actions';
import { ConfirmForm } from '@/portal/waiting/confirm-form';
import { NUMBER_KINDS, type NumberKind } from '@/shared/identity/numbers';
import { dateText, memberNumberText } from '@/shared/members/labels';
import { today } from '@/shared/members/periods';
import { COUNTRIES } from '@/shared/members/places';
import { WAITING_STATES } from '@/shared/waiting/labels';
import { type Details, type Doubt, DOUBTS } from '@/shared/waiting/workbook';

// No name in the title of the tab: it stays behind in the history of the browser.
export const metadata = { title: 'Excel listesi' };

const TONE = { waiting: 'wait', confirmed: 'good', skipped: 'plain' } as const;

export default async function WaitingPersonPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireLevel('payments', 'view');
  const me = await requireLevel('members', 'view');
  const [{ id }, { onaylandi }] = [await params, await searchParams];
  if (!/^\d{1,9}$/.test(id)) notFound();
  const [payload, mayEdit, access] = [await payloadClient(), (await mayI('members', 'edit')) && (await mayI('payments', 'edit')), { user: me, overrideAccess: false, depth: 0 } as const];
  const person = await payload.findByID({ collection: 'waiting-members', id: Number(id), disableErrors: true, ...access });
  if (!person) notFound();
  const last = typeof onaylandi === 'string' && /^\d{1,9}$/.test(onaylandi) ? await payload.findByID({ collection: 'members', id: Number(onaylandi), disableErrors: true, ...access }) : null;
  const { totalDocs: left } = await payload.count({ collection: 'waiting-members', where: { state: { equals: 'waiting' } }, user: me, overrideAccess: false });
  const [details, doubts, kinds] = [person.details as Details | null, (person.doubts as Doubt[] | null) ?? [], (person.numberKinds as NumberKind[] | null) ?? []];

  return (
    <>
      <Top current="/uyeler/aktarim" />
      <main className="page">
        <p className="links"><Link href="/uyeler/aktarim">← Excel listesi</Link><span className="inline-flex min-h-11 items-center text-muted">{left} kişi bekliyor</span></p>
        {last && <p role="status" className="rounded-lg bg-green-pale px-3.25 py-2.75 text-sm text-green"><Link href={`/uyeler/${last.id}`}>{last.firstName} {last.lastName}</Link> üye oldu. Sıradaki kişi aşağıda.</p>}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="wrap-anywhere">
            <h1>{[person.firstName, person.lastName].filter(Boolean).join(' ')}</h1>
            <p className="text-muted">{memberNumberText(person.memberNumber)}</p>
          </div>
          <Badge tone={TONE[person.state]}>{WAITING_STATES[person.state]}</Badge>
        </div>
        {person.state === 'confirmed' && <p className="card block">{person.decidedAt && dateText(person.decidedAt)} tarihinde üye yapıldı. {typeof person.member === 'number' && <Link href={`/uyeler/${person.member}`}>Üye kaydını aç</Link>}</p>}
        {person.state === 'skipped' && (
          <section className="card">
            <p><b>{person.decidedAt && dateText(person.decidedAt)} tarihinde üye yapılmadı.</b> {person.reason}</p>
            {mayEdit && <Form action={returnStep} button="Yeniden sıraya al" quiet><input type="hidden" name="id" value={person.id} /></Form>}
          </section>
        )}
        {person.state === 'waiting' && details && (
          <>
            {(doubts.length > 0 || details.notes.length > 0) && (
              <section className="card gap-2 border-[#E5CF7A] bg-[#FFF9E0] py-5">
                <h2>{doubts.length > 0 ? 'Bunlara bak' : 'Excel’deki notlar'}</h2>
                <ul className="list-disc pl-5 text-sm">
                  {doubts.map((doubt) => <li key={doubt}>{DOUBTS[doubt]}</li>)}
                  {details.notes.map((note) => <li key={note}>Excel’deki not: {note}</li>)}
                </ul>
              </section>
            )}
            {mayEdit ? <ConfirmForm key={person.id} id={person.id} memberNumber={person.memberNumber} firstName={person.firstName ?? ''} lastName={person.lastName ?? ''} details={details} countries={COUNTRIES.map(({ value, label }) => [value, label])} today={today()} /> : <p className="card">Yalnızca üyeleri ve ödemeleri düzenleyebilen biri onaylayabilir.</p>}
            <p className="card text-sm text-muted">{kinds.length ? `Excel’de kayıtlı numaralar: ${kinds.map((kind) => NUMBER_KINDS[kind]).join(', ')}. Şifreli saklanır ve onaylayınca üye kaydına geçer; orada açılabilir ve düzeltilebilir.` : 'Excel’de kimlik veya Passolig numarası yok.'}</p>
            {mayEdit && (
              <section className="card">
                <details>
                  <summary>Üye yapma</summary>
                  <div className="pt-2"><Form action={skipStep} button="Üye yapma">
                    <input type="hidden" name="id" value={person.id} />
                    <p className="text-sm text-muted">Kişi üye olmaz, numarası başkasına verilmez. İstersen geri alabilirsin.</p>
                    <label>Neden<textarea name="reason" className="min-h-24 w-full rounded-[10px] border border-edge bg-white px-3.5 py-2 text-base/normal font-normal" maxLength={1000} required /></label>
                  </Form></div>
                </details>
              </section>
            )}
          </>
        )}
      </main>
    </>
  );
}
