'use client';

import { type FormEvent, startTransition, useActionState, useState } from 'react';
import { Select } from '@/portal/select';
import { FEE_TYPES, GENDERS } from '@/shared/members/labels';
import { HOME_COUNTRY, PROVINCES } from '@/shared/members/places';
import { SAVED_METHODS } from '@/shared/payments/labels';
import { WORKBOOK_YEAR } from '@/shared/waiting/labels';
import type { Details } from '@/shared/waiting/workbook';
import { NUMBER_KINDS, type NumberKind } from '@/shared/identity/numbers';
import { confirmStep, showNumbersStep } from './actions';

type Props = { id: number; memberNumber: number; firstName: string; lastName: string; details: Details; countries: [string, string][]; today: string; /** Which identity numbers the workbook has. */ kinds: NumberKind[]; mayOpen: boolean };

const NONE = ['', 'Bilinmiyor'] as const;
const box = 'mt-0.5 size-5 min-h-0 shrink-0';
const tick = 'flex min-h-11 cursor-pointer items-start gap-2.5 py-2';

/** Everything from the workbook, filled in and open to change. What is typed stays after a mistake. */
export function ConfirmForm({ id, memberNumber, firstName, lastName, details, countries, today, kinds, mayOpen }: Props) {
  const { payment } = details;
  const [state, submit, busy] = useActionState(confirmStep, {});
  const [{ numbers, error: closed }, open, opening] = useActionState(showNumbersStep, {});
  const [paid, setPaid] = useState(payment ? 'yes' : 'no');
  const [dayUnknown, setDayUnknown] = useState(!!payment && !payment.paidOn);

  // Not as the `action` of the form: React would then empty the fields after a mistake.
  const send = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    startTransition(() => submit(form));
  };

  return (
    <form onSubmit={send} aria-label="Bilgileri kontrol et" className="grid gap-4.5">
      <input type="hidden" name="id" value={id} />
      <section className="card">
        <h2>Üyelik</h2>
        <div className="fields">
          <label>Üye numarası<input name="memberNumber" inputMode="numeric" autoComplete="off" required maxLength={5} defaultValue={memberNumber} /></label>
          <label>Ad<input name="firstName" autoComplete="off" required maxLength={100} defaultValue={firstName} /></label>
          <label>Soyad<input name="lastName" autoComplete="off" required maxLength={100} defaultValue={lastName} /></label>
          <Select name="feeType" label="Aidat türü" options={Object.entries(FEE_TYPES)} defaultValue={details.feeType} />
        </div>
        <div>
          <label className={tick}><input type="checkbox" name="cardPrinted" value="yes" className={box} defaultChecked={details.cardPrinted} />Üye kartı basıldı</label>
          <label className={tick}><input type="checkbox" name="congressMember" value="yes" className={box} defaultChecked={details.congressMember} />Fenerbahçe SK kongre üyesi</label>
          <label className="mt-2">Kongre üyesi numarası<input name="congressNumber" autoComplete="off" maxLength={40} defaultValue={details.congressNumber} /></label>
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
              <label>Tutar (€)<input name="amount" inputMode="decimal" autoComplete="off" maxLength={9} defaultValue={payment?.amount ? String(payment.amount).replace('.', ',') : ''} /></label>
              <label>Ödeme tarihi<input name="paidOn" type="date" max={today} defaultValue={payment?.paidOn ?? ''} disabled={dayUnknown} /></label>
              <Select name="method" label="Yöntem" options={Object.entries(SAVED_METHODS)} defaultValue={payment?.method ?? 'bank'} />
            </div>
            <div>
              <label className={tick}><input type="checkbox" name="dayUnknown" value="yes" className={box} checked={dayUnknown} onChange={(event) => setDayUnknown(event.target.checked)} />Tarihi bilinmiyor: üyelik 31.12.{WORKBOOK_YEAR} tarihinde bitmiş sayılır</label>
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
          <label>Telefon<input name="phone" type="tel" autoComplete="off" maxLength={40} defaultValue={details.phone} /></label>
          <label>E-posta<input name="email" type="email" autoComplete="off" maxLength={254} /></label>
          <label>Doğum tarihi<input name="birthDate" type="date" max={today} defaultValue={details.birthDate} /></label>
          <Select name="gender" label="Cinsiyet" options={[NONE, ...Object.entries(GENDERS)]} defaultValue={details.gender ?? ''} />
          <label>Sokak ve numara<input name="address" autoComplete="off" maxLength={200} defaultValue={details.address} /></label>
          <label>Posta kodu<input name="postalCode" autoComplete="off" maxLength={12} defaultValue={details.postalCode} /></label>
          <label>Şehir<input name="city" autoComplete="off" maxLength={100} defaultValue={details.city} /></label>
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
              {(Object.entries(NUMBER_KINDS) as [NumberKind, string][]).map(([kind, name]) => <label key={kind}>{name}<input name={kind} autoComplete="off" maxLength={24} defaultValue={numbers[kind]} /></label>)}
            </div>
            <p className="text-sm text-muted">Düzeltebilir veya doğru alana taşıyabilirsin. Onaylayınca kaydedilir; boş bıraktığın numara silinir.</p>
          </>
        )}
      </section>
      <div role="status" aria-live="polite">{state.error && !busy && <p className="rounded-lg bg-red-pale px-3.25 py-2.75 text-sm text-red">{state.error}</p>}</div>
      <button disabled={busy}>{busy ? 'Bekle…' : 'Onayla, üye yap'}</button>
    </form>
  );
}
