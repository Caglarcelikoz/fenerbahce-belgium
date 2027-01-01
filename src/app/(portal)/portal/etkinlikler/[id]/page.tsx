import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Badge } from '@/portal/badge';
import { cancelStep, givePlaceStep, paidStep } from '@/portal/events/actions';
import { EVENT, type Registration, registrationsOf, titleOf } from '@/portal/events/list';
import { Choice } from '@/portal/filters';
import { Form } from '@/portal/form';
import { mayI, payloadClient, requireLevel } from '@/portal/session';
import { Top } from '@/portal/top';
import { eventTime, REGISTRATION_STATES, type RegistrationState } from '@/shared/events/events';
import { isOnline } from '@/shared/events/registrations';
import { dateText, memberNumberText } from '@/shared/members/labels';
import { euro } from '@/shared/payments/labels';
import { eventReference } from '@/shared/payments/reference';
import { sum } from '@/shared/payments/rules';

export const metadata = { title: 'Etkinlik kayıtları' };

const TONE = { registered: 'good', waiting: 'wait', cancelled: 'plain' } as const;
const PAID = { evet: 'Ödedi', hayir: 'Ödemedi' } as const;

export default async function EventPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await requireLevel('door', 'view');
  const [{ id }, query] = [await params, await searchParams];
  if (!/^[1-9]\d{0,8}$/.test(id)) notFound();
  const [payload, mayEdit, seesMembers, seesContent] = [await payloadClient(), await mayI('door', 'edit'), await mayI('members', 'view'), await mayI('content', 'view')];
  const [event, all] = await Promise.all([payload.findByID({ collection: 'events', id: Number(id), locale: 'all', depth: 0, disableErrors: true, select: EVENT }), registrationsOf(payload, Number(id), user)]);
  if (!event) notFound();
  const filter = { durum: Object.keys(REGISTRATION_STATES).find((state) => state === query.durum) ?? '', odeme: Object.keys(PAID).find((one) => one === query.odeme) ?? '' };
  const asksMoney = all.some(({ amount }) => amount > 0);
  const found = all.filter(({ state, amount, paidOn }) => (filter.durum ? state === filter.durum : state !== 'cancelled') && (!filter.odeme || (amount > 0 && !!paidOn === (filter.odeme === 'evet'))));
  const people = (state: RegistrationState) => sum(all.filter((row) => row.state === state).map(({ places }) => places));
  const taken = people('registered');
  const [received, open] = [true, false].map((paid) => sum(all.filter(({ state, paidOn }) => state === 'registered' && !!paidOn === paid).map(({ amount }) => amount)));
  const list = { path: `/etkinlikler/${id}`, filter };
  return (
    <>
      <Top current="/etkinlikler" />
      <main className="page">
        <p className="links"><Link href="/etkinlikler">← Etkinlik kayıtları</Link></p>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="wrap-anywhere">
            <h1>{titleOf(event)}</h1>
            <p className="text-muted">{eventTime(event.startsAt)} · {event.place}{!isOnline(event) && ' · Taslak'}</p>
          </div>
          {seesContent && <p className="links"><a href={`/cms/collections/events/${id}`}>Etkinliği düzenle</a></p>}
        </div>
        <dl className="card grid-cols-2 gap-3 py-4 sm:grid-cols-4">
          {[['Gelen', `${taken}${event.capacity ? ` / ${event.capacity}` : ''} kişi`], ['Yedek listede', `${people('waiting')} kişi`], ...(asksMoney ? [['Ödenen', euro(received)], ['Beklenen', euro(open)]] : [])].map(([label, value]) => (
            <div key={label}><dt className="text-sm text-muted">{label}</dt><dd className="text-lg font-semibold tabular-nums">{value}</dd></div>
          ))}
        </dl>
        {all.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-2">
              <Choice {...list} name="durum" label="Durum" options={[['', 'Kayıtlı ve yedek'], ...Object.entries(REGISTRATION_STATES)]} />
              {asksMoney && <Choice {...list} name="odeme" label="Ödeme" options={[['', 'Hepsi'], ...Object.entries(PAID)]} />}
            </div>
            <p className="links"><a href={`/etkinlikler/${id}/csv`} download>Excel için indir</a></p>
          </div>
        )}
        {found.length === 0 ? <p className="text-sm text-muted">{all.length ? 'Bu filtreyle kayıt yok.' : 'Henüz kimse kaydolmadı.'}</p> : <ul className="card gap-0 py-2">{found.map((row) => <Row key={row.id} row={row} mayEdit={mayEdit} seesMembers={seesMembers} />)}</ul>}
      </main>
    </>
  );
}

function Row({ row, mayEdit, seesMembers }: { row: Registration; mayEdit: boolean; seesMembers: boolean }) {
  const { id, name, number, member, places, state, amount, paidOn, email, answers, createdAt } = row;
  const key = <input type="hidden" name="id" value={id} />;
  return (
    <li className="grid gap-2 border-t border-line py-3.5 wrap-anywhere first:border-0">
      <div className="grid items-start gap-x-4 gap-y-1 sm:grid-cols-[minmax(0,1fr)_auto]">
        <div>
          <p>{member && seesMembers ? <Link className="inline-flex min-h-6 items-center font-semibold" href={`/uyeler/${member as number}`}>{name}</Link> : <b>{name}</b>} · {places} kişi</p>
          <p className="text-sm text-muted">{number ? memberNumberText(number) : member ? 'Üye' : 'Misafir'}{!member && email && ` · ${email}`} · {eventTime(createdAt)}</p>
        </div>
        <span className="flex flex-wrap gap-1.5">
          <Badge tone={TONE[state]}>{REGISTRATION_STATES[state]}</Badge>
          {amount > 0 && <Badge tone={paidOn ? 'good' : state === 'registered' ? 'wait' : 'plain'}>{paidOn ? `${euro(amount)} ödendi, ${dateText(paidOn)}` : `${euro(amount)} ödenmedi`}</Badge>}
        </span>
      </div>
      {!!answers?.length && <dl className="grid gap-1 text-sm">{answers.map(({ id: answer, question, answer: said }) => <div key={answer}><dt className="inline text-muted">{question}: </dt><dd className="inline font-semibold whitespace-pre-line">{said}</dd></div>)}</dl>}
      {amount > 0 && !paidOn && state === 'registered' && <p className="text-sm text-muted">Havale açıklaması: <span className="tabular-nums">{eventReference(id)}</span></p>}
      {mayEdit && (state !== 'cancelled' || (amount > 0 && paidOn)) && (
        <div className="flex flex-wrap items-start gap-2.5">
          {state === 'waiting' && <Form action={givePlaceStep} button="Yer ver">{key}</Form>}
          {amount > 0 && (paidOn || state === 'registered') && <Form action={paidStep} button={paidOn ? 'Ödemeyi geri al' : 'Ödendi'} quiet>{key}<input type="hidden" name="paid" value={paidOn ? 'no' : 'yes'} /></Form>}
          {state !== 'cancelled' && (
            <details>
              <summary>Kaydı iptal et</summary>
              <div className="grid gap-2 pt-1">
                <p className="text-sm">{name} bir iptal e-postası alır.{paidOn && ' Geri ödemeyi sen yaparsın.'}</p>
                <Form action={cancelStep} button="Evet, iptal et">{key}</Form>
              </div>
            </details>
          )}
        </div>
      )}
    </li>
  );
}
