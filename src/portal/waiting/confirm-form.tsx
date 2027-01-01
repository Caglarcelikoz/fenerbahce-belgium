'use client';

import { type FormEvent, startTransition, useActionState, useRef, useState } from 'react';
import { FoundProblems, Input, useProblems } from '@/portal/field';
import { Select } from '@/portal/select';
import { FEE_TYPES, GENDERS } from '@/shared/members/labels';
import { HOME_COUNTRY, PROVINCES } from '@/shared/members/places';
import { SAVED_METHODS } from '@/shared/payments/labels';
import { WORKBOOK_YEAR } from '@/shared/waiting/labels';
import type { Details } from '@/shared/waiting/workbook';
import { NUMBER_KINDS, type NumberKind } from '@/shared/identity/numbers';
import { type ConfirmState, confirmStep, showNumbersStep } from './actions';

type Props = { id: number; memberNumber: number; firstName: string; lastName: string; details: Details; countries: [string, string][]; today: string; /** Which identity numbers the workbook has. */ kinds: NumberKind[]; mayOpen: boolean };

const NONE = ['', 'Bilinmiyor'] as const;
const box = 'mt-0.5 size-5 min-h-0 shrink-0';
const tick = 'flex min-h-11 cursor-pointer items-start gap-2.5 py-2';

/** Everything from the workbook, filled in and open to change. What is typed stays after a mistake. */
export function ConfirmForm({ id, memberNumber, firstName, lastName, details, countries, today, kinds, mayOpen }: Props) {
  const { payment } = details;
  const { found, check, point, changed } = useProblems();
  const form = useRef<HTMLFormElement>(null);
  const [state, submit, busy] = useActionState(async (before: ConfirmState, filled: FormData) => {
    const answer = await confirmStep(before, filled);
    if (answer?.problems && form.current) point(form.current, answer.problems);
    return answer ?? {}; // nothing comes back when the next person opens
  }, {});
  const [{ numbers, error: closed }, open, opening] = useActionState(showNumbersStep, {});
  const [paid, setPaid] = useState(payment ? 'yes' : 'no');
  const [dayUnknown, setDayUnknown] = useState(!!payment && !payment.paidOn);

  // Not as the `action` of the form: React would then empty the fields after a mistake.
  const send = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!check(event.currentTarget)) return;
    const filled = new FormData(event.currentTarget);
    startTransition(() => submit(filled));
  };

  return (
    <FoundProblems value={found}><form ref={form} onSubmit={send} onChange={changed} noValidate aria-label="Bilgileri kontrol et" className="grid gap-4.5">
      <input type="hidden" name="id" value={id} />
      <section className="card">
        <h2>Üyelik</h2>
        <div className="fields">
          <Input label="Üye numarası" name="memberNumber" inputMode="numeric" autoComplete="off" required maxLength={5} defaultValue={memberNumber} />
          <Input label="Ad" name="firstName" autoComplete="off" required maxLength={100} defaultValue={firstName} />
          <Input label="Soyad" name="lastName" autoComplete="off" required maxLength={100} defaultValue={lastName} />
          <Select name="feeType" label="Aidat türü" options={Object.entries(FEE_TYPES)} defaultValue={details.feeType} />
        </div>
        <div>
          <label className={tick}><input type="checkbox" name="cardPrinted" value="yes" className={box} defaultChecked={details.cardPrinted} />Üye kartı basıldı</label>
          <label className={tick}><input type="checkbox" name="congressMember" value="yes" className={box} defaultChecked={details.congressMember} />Fenerbahçe SK kongre üyesi</label>
          <div className="mt-2"><Input label="Kongre üyesi numarası" name="congressNumber" autoComplete="off" maxLength={40} defaultValue={details.congressNumber} /></div>
        </div>
      </section>
      <section className="card">
        <div>
          <h2>Son ödeme</h2>
          <p className="text-sm text-muted">Üyelik, ödeme tarihinden başlayarak 12 ay sürer. Çocuk üyeler aidattan muaftır; onlarda bu bölüm kullanılmaz.</p>
        </div>
        <fieldset>
          <legend className="sr-only">Ödedi mi?</legend>
          <div className="flex flex-wrap gap-2">
            {([['yes', 'Ödedi'], ['no', 'Ödemedi']] as const).map(([value, label]) => (
              <label key={value} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-full bg-white px-4 inset-ring inset-ring-edge has-checked:bg-navy has-checked:text-white has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-[#2F6BFF]">
                <input type="radio" name="paid" value={value} className="sr-only" checked={paid === value} onChange={() => setPaid(value)} />{label}
              </label>
            ))}
          </div>
        </fieldset>
        {paid === 'no' ? <p className="text-sm text-muted">Üyeliği “Süresi doldu” olur. Numarası onda kalır; ödeyince yeniden aktif olur.</p> : (
          <>
            <div className="fields">
              <Input label="Tutar (€)" name="amount" inputMode="decimal" autoComplete="off" maxLength={9} defaultValue={payment?.amount ? String(payment.amount).replace('.', ',') : ''} />
              <Input label="Ödeme tarihi" name="paidOn" type="date" max={today} defaultValue={payment?.paidOn ?? ''} disabled={dayUnknown} />
              <Select name="method" label="Yöntem" options={Object.entries(SAVED_METHODS)} defaultValue={payment?.method ?? 'bank'} />
            </div>
            <div>
              <label className={tick}><input type="checkbox" name="dayUnknown" value="yes" className={box} checked={dayUnknown} onChange={(event) => { setDayUnknown(event.target.checked); found.clear('paidOn'); }} />Tarihi bilinmiyor: üyelik 31.12.{WORKBOOK_YEAR} tarihinde bitmiş sayılır</label>
              <label className={tick}><input type="checkbox" name="enough" value="yes" className={box} />Aidattan az olsa da tam ödeme say</label>
            </div>
          </>
        )}
      </section>
      <section className="card">
        <div>
          <h2>Kişisel bilgiler</h2>
          <p className="text-sm text-muted">Bilmediklerini boş bırak. Üye, hesabını açınca eksikleri kendisi tamamlar.</p>
        </div>
        <div className="fields">
          <Input label="Telefon" name="phone" type="tel" autoComplete="off" maxLength={40} defaultValue={details.phone} />
          <Input label="E-posta" name="email" type="email" autoComplete="off" maxLength={254} />
          <Input label="Doğum tarihi" name="birthDate" type="date" max={today} defaultValue={details.birthDate} />
          <Select name="gender" label="Cinsiyet" options={[NONE, ...Object.entries(GENDERS)]} defaultValue={details.gender ?? ''} />
          <Input label="Sokak ve numara" name="address" autoComplete="off" maxLength={200} defaultValue={details.address} />
          <Input label="Posta kodu" name="postalCode" autoComplete="off" maxLength={12} defaultValue={details.postalCode} />
          <Input label="Şehir" name="city" autoComplete="off" maxLength={100} defaultValue={details.city} />
          <Select name="country" label="Ülke" options={[NONE, ...countries]} defaultValue={details.postalCode ? HOME_COUNTRY : ''} />
          <Select name="province" label="Bölge (yalnızca Belçika)" options={[NONE, ...Object.entries(PROVINCES)]} defaultValue="" />
        </div>
      </section>
      <section className="card">
        <div>
          <h2>Kimlik numaraları</h2>
          <p className="text-sm text-muted">{kinds.length ? `Excel’de var: ${kinds.map((kind) => NUMBER_KINDS[kind]).join(', ')}.` : 'Excel’de numara yok.'} {mayOpen ? 'Her açılış, kim ve ne zaman, kayıtlara yazılır.' : 'Yalnızca yöneticiler açabilir. Onaylayınca üye kaydına geçer.'}</p>
        </div>
        {mayOpen && !numbers && <button type="button" className="justify-self-start bg-white text-navy inset-ring-[1.5px] inset-ring-edge" disabled={opening} onClick={() => { const form = new FormData(); form.set('id', String(id)); startTransition(() => open(form)); }}>{opening ? 'Bekle…' : kinds.length ? 'Numaraları göster' : 'Numara ekle'}</button>}
        {closed && <p role="alert" className="text-sm text-red">{closed}</p>}
        {numbers && (
          <>
            <input type="hidden" name="numbersOpen" value="yes" />
            <div className="fields">
              {(Object.entries(NUMBER_KINDS) as [NumberKind, string][]).map(([kind, name]) => <Input key={kind} label={name} name={kind} autoComplete="off" maxLength={24} defaultValue={numbers[kind]} />)}
            </div>
            <p className="text-sm text-muted">Düzeltebilir veya doğru alana taşıyabilirsin. Onaylayınca kaydedilir; boş bıraktığın numara silinir.</p>
          </>
        )}
      </section>
      <div role="status" aria-live="polite">{!busy && (state.error || Object.keys(found.problems).length > 0) && <p className="rounded-lg bg-red-pale px-3.25 py-2.75 text-sm text-red">{state.error ?? 'İşaretli alanları kontrol et.'}</p>}</div>
      <button disabled={busy}>{busy ? 'Bekle…' : 'Onayla, üye yap'}</button>
    </form></FoundProblems>
  );
}
