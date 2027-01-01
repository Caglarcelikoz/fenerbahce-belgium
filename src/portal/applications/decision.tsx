import Link from 'next/link';
import type { TypedUser } from 'payload';
import type { Application } from '@/payload-types';
import { Badge } from '@/portal/badge';
import { Form } from '@/portal/form';
import { StatusBadge } from '@/portal/members/badges';
import { Select } from '@/portal/select';
import { mayI, payloadClient } from '@/portal/session';
import { askedOf, MISSING } from '@/shared/applications/missing';
import { CHECKS, type Check, standing, suggestedFee } from '@/shared/applications/review';
import { dateText, FEE_TYPES, memberNumberText } from '@/shared/members/labels';
import { today } from '@/shared/members/periods';
import { placeText } from '@/shared/members/places';
import { dayInBelgium, memberStatus } from '@/shared/members/status';
import { euro } from '@/shared/payments/labels';
import { feeOn, type PaidFeeType } from '@/shared/payments/rules';
import { fullName } from '@/shared/references/match';
import { approveStep, askStep, rejectStep, tickStep, whoStep } from './decision-actions';

const idOf = (value: unknown) => Number(typeof value === 'object' && value && 'id' in value ? value.id : value) || 0;
const ROW = 'flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-line py-3 first:border-0 first:pt-0';

async function names(payload: Awaited<ReturnType<typeof payloadClient>>) {
  const { docs } = await payload.find({ collection: 'board-users', pagination: false, depth: 0, select: { name: true } });
  return (id: unknown) => docs.find((user) => user.id === idOf(id))?.name ?? 'Eski kullanıcı';
}

/** What was decided, by whom, and for the board only why. */
export async function Decided({ application }: { application: Application }) {
  const nameOf = await names(await payloadClient());
  const approved = application.state === 'approved';
  return (
    <section className="card">
      <div className="flex flex-wrap items-center justify-between gap-2"><h2>Karar</h2><Badge tone={approved ? 'good' : 'stop'}>{approved ? 'Onaylandı' : 'Reddedildi'}</Badge></div>
      <p>{[...new Set(approved ? (application.approvals ?? []).map(({ by }) => nameOf(by)) : [nameOf(application.decidedBy)])].join(', ')} · {application.decidedAt && dateText(application.decidedAt)}</p>
      {approved && idOf(application.member) > 0 && <p><Link className="font-semibold" href={`/uyeler/${idOf(application.member)}`}>Üye sayfasını aç</Link><span className="block text-sm text-muted">Fotoğraf ve kimlik numaraları artık orada. Ödeme bilgileri üyeye gönderildi.</span></p>}
      {!approved && <p className="wrap-anywhere whitespace-pre-line"><b>Neden:</b> {application.rejectionReason}<span className="block text-sm text-muted">Bu nedeni yalnızca yönetim görür. Adaya nedeni yazılmadı. Bu başvuru, karardan 2 yıl sonra kendiliğinden silinir.</span></p>}
    </section>
  );
}

/** Everything that leads to a yes or a no (FB-14). */
export async function Decision({ application, me }: { application: Application; me: TypedUser & { role?: string | null } }) {
  const payload = await payloadClient();
  const [now, nameOf, mayEdit, mayIdentity, { docs: years }, { docs: others }] = await Promise.all([
    standing(payload, application), names(payload), mayI('members', 'edit'), mayI('identity', 'edit'), payload.find({ collection: 'fees', pagination: false, depth: 0 }),
    payload.find({ collection: 'applications', where: { and: [{ id: { not_equals: application.id } }, { or: [{ email: { equals: application.email } }, { phone: { equals: application.phone } }] }] }, sort: '-createdAt', limit: 5, depth: 0, select: { firstName: true, lastName: true, createdAt: true } }),
  ]);
  const { confirmed, same, chosen, ticks, todo, approvals, needed } = now;
  const administrator = me.role === 'administrator';
  const locked = approvals.length > 0;
  const mine = approvals.some(({ by }) => idOf(by) === me.id);
  const asked = askedOf(application);
  const fee = await suggestedFee(payload, application, chosen);
  const fees = (Object.keys(FEE_TYPES) as (keyof typeof FEE_TYPES)[]).filter((type): type is PaidFeeType => type !== 'child').map((type): [string, string] => {
    const amount = feeOn(years, type, today());
    return [type, `${FEE_TYPES[type]}: ${amount === null ? 'tutar girilmemiş' : euro(amount)}`];
  });
  const id = <input type="hidden" name="id" value={application.id} />;

  return (
    <section className="card" id="karar">
      <h2>Karar</h2>
      <ul>
        <li className={ROW}><span className="font-semibold">İki referans onayı</span><Badge tone={confirmed < 2 ? 'wait' : 'good'}>{`${confirmed} / 2`}</Badge></li>
        {(Object.entries(CHECKS) as [Check, string][]).map(([check, name]) => {
          const done = ticks[check];
          const may = mayEdit && !locked && (check !== 'identity' || mayIdentity);
          return (
            <li key={check} className={ROW}>
              <div className="min-w-0 flex-1 basis-60"><span className="font-semibold">{name}</span>
                <span className="block text-sm text-muted">{done ? `${nameOf(done.by)}, ${dateText(done.at)}` : check === 'identity' ? (mayIdentity ? 'Yukarıdaki Kimlik bölümünde “Kontrol ettim, sil” de bunu işaretler.' : 'Yalnızca yöneticiler kontrol edebilir.') : ''}</span>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                {done ? <Badge tone="good">Tamam</Badge> : !may && <Badge tone="wait">Bekliyor</Badge>}
                {may && <Form action={tickStep} button={done ? 'Geri al' : 'Kontrol ettim'} quiet>{id}<input type="hidden" name="check" value={check} /><input type="hidden" name="on" value={done ? 'no' : 'yes'} /></Form>}
              </div>
            </li>
          );
        })}
      </ul>

      {same.length > 0 && (
        <div className="grid gap-2 rounded-lg bg-back px-3.5 py-3">
          <h3 className="font-semibold">Bu kişi daha önce üye olmuş olabilir</h3>
          <p className="text-sm text-muted">Aynı kişiyse yeni kayıt açılmaz: eski kaydı yeni bilgilerle güncellenir, üye numarası varsa onda kalır ve ödeyince üyeliği yeniden başlar.</p>
          <ul>
            {same.map((person) => (
              <li key={person.id} className={ROW}>
                <div className="wrap-anywhere">
                  <Link className="font-semibold" href={`/uyeler/${person.id}`}>{fullName(person)}</Link>
                  <span className="block text-sm text-muted">{[person.memberNumber ? memberNumberText(person.memberNumber) : 'Numarası yok', person.birthDate ? dateText(person.birthDate) : 'Doğum tarihi bilinmiyor', placeText(person)].filter(Boolean).join(' · ')}</span>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <StatusBadge state={memberStatus(person)} />
                  {chosen?.id === person.id ? <Badge tone="good">Aynı kişi</Badge> : mayEdit && !locked && <Form action={whoStep} button="Aynı kişi" quiet>{id}<input type="hidden" name="who" value={person.id} /></Form>}
                </div>
              </li>
            ))}
          </ul>
          {application.isNew ? <p className="font-semibold">Yeni kişi olarak işaretlendi.</p> : mayEdit && !locked && <Form action={whoStep} button="Hiçbiri, yeni kişi" quiet>{id}<input type="hidden" name="who" value="new" /></Form>}
        </div>
      )}

      {others.length > 0 && (
        <p className="rounded-lg bg-back px-3.5 py-3 text-sm">Aynı e-posta veya telefonla başka başvuru var: {others.map((other, i) => <span key={other.id}>{i > 0 && ', '}<Link href={`/basvurular/${other.id}`}>{other.firstName} {other.lastName}, {dateText(other.createdAt)}</Link></span>)}</p>
      )}

      {asked.length > 0 && application.missingUntil && (
        <p className="rounded-lg bg-[#FFF3BF] px-3.5 py-3 text-sm text-[#5C4700]"><b>Adaydan istendi:</b> {asked.map((name) => MISSING[name]).join(', ')}. {dayInBelgium(application.missingUntil) < today() ? 'Yanıt gelmedi, bağlantının süresi doldu.' : `Bağlantı ${dateText(application.missingUntil)} tarihine kadar çalışır.`}</p>
      )}

      {needed > 1 && <p>{approvals.length} / {needed} onay{approvals.length > 0 && `: ${approvals.map(({ by }) => nameOf(by)).join(', ')}`}</p>}

      {!mayEdit ? null : (
        <div className="grid gap-4 border-t border-line pt-4">
          {todo.length > 0 ? (
            <div><p className="font-semibold">Onaylamadan önce</p><ul className="list-disc pl-5 text-sm">{todo.map((line) => <li key={line}>{line}</li>)}</ul></div>
          ) : !administrator ? <p className="text-sm text-muted">Her şey hazır. Yalnızca yöneticiler karar verebilir.</p> : mine && approvals.length < needed ? <p className="text-sm text-muted">Sen onayladın. Başka bir yönetici de onaylamalı.</p> : (
            <Form action={approveStep} button="Başvuruyu onayla">
              {id}
              <Select key={fee} name="feeType" label="Aidat türü" options={fees} defaultValue={fee} />
              <p className="text-sm text-muted">{chosen ? `${fullName(chosen)} adlı üyenin kaydı güncellenir` : 'Yeni bir üye kaydı açılır'} ve kişiye ödeme bilgileri gönderilir. Üyelik, ödeme onaylanınca başlar.</p>
            </Form>
          )}
          <details>
            <summary>Eksik bilgi iste</summary>
            <div className="pt-2">
              <Form action={askStep} button="Adaya yaz">
                {id}
                <p className="text-sm text-muted">Aday bir bağlantı alır ve yalnızca seçtiklerini yeniden doldurur.{locked && ' Verilen onaylar silinir.'}</p>
                <div className="grid gap-x-6 sm:grid-cols-2">
                  {Object.entries(MISSING).map(([name, label]) => <label key={name} className="flex min-h-11 items-center gap-2.5 font-normal"><input type="checkbox" name="missing" value={name} className="size-5 min-h-0 shrink-0" />{label}</label>)}
                </div>
              </Form>
            </div>
          </details>
          {administrator && (
            <details>
              <summary>Reddet</summary>
              <div className="pt-2">
                <Form action={rejectStep} button="Eminim, başvuruyu reddet">
                  {id}
                  <p className="text-sm text-muted">Aday, kabul edilmediğini öğrenir ama nedenini öğrenmez. Bu geri alınamaz; kişi yeniden başvurabilir. Kimlik fotokopisi hemen, geri kalan bilgiler 2 yıl sonra silinir.</p>
                  <label>Neden (yalnızca yönetim görür)<textarea name="reason" className="min-h-24 w-full rounded-[10px] border border-edge bg-white px-3.5 py-2 text-base/normal font-normal" maxLength={1000} required /></label>
                </Form>
              </div>
            </details>
          )}
        </div>
      )}
    </section>
  );
}
