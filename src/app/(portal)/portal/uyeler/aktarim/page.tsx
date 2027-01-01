import Link from 'next/link';
import { addressOf } from '@/portal/address';
import { Badge } from '@/portal/badge';
import { Choice, Search } from '@/portal/filters';
import { mayI, payloadClient, requireLevel } from '@/portal/session';
import { Top } from '@/portal/top';
import { ImportForm } from '@/portal/waiting/import-form';
import { memberNumberText } from '@/shared/members/labels';
import { plain } from '@/shared/members/names';
import { WAITING_STATES, type WaitingState } from '@/shared/waiting/labels';
import type { Doubt } from '@/shared/waiting/workbook';

export const metadata = { title: 'Excel listesi' };

const PER_PAGE = 50;
const TONE = { waiting: 'wait', confirmed: 'good', skipped: 'plain' } as const;

export default async function WaitingPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireLevel('payments', 'view');
  const me = await requireLevel('members', 'view');
  const [payload, mayEdit, query] = [await payloadClient(), (await mayI('members', 'edit')) && (await mayI('payments', 'edit')), await searchParams];
  const { docs: people } = await payload.find({
    collection: 'waiting-members', sort: 'memberNumber', pagination: false, depth: 0, user: me, overrideAccess: false,
    select: { memberNumber: true, firstName: true, lastName: true, state: true, doubts: true, member: true },
  });

  const get = (name: string) => (typeof query[name] === 'string' ? query[name].trim().slice(0, 100) : '');
  const filter = { ara: get('ara'), durum: Object.hasOwn(WAITING_STATES, get('durum')) ? get('durum') : '', bak: get('bak') === 'evet' ? 'evet' : '' };
  const list = { path: '/uyeler/aktarim', filter };
  const words = plain(filter.ara).split(/\s+/).filter(Boolean);
  const doubtsOf = (person: (typeof people)[number]) => (person.doubts as Doubt[] | null) ?? [];
  const found = people.filter((person) => {
    const text = plain(`${person.firstName ?? ''} ${person.lastName ?? ''} ${memberNumberText(person.memberNumber)}`);
    return (!filter.durum || person.state === filter.durum) && (!filter.bak || doubtsOf(person).length > 0) && words.every((word) => text.includes(word));
  });
  const count = (state: WaitingState) => people.filter((person) => person.state === state).length;
  const first = people.find(({ state }) => state === 'waiting');
  const pages = Math.max(Math.ceil(found.length / PER_PAGE), 1);
  const page = Math.min(Math.max(Math.trunc(Number(query.sayfa)) || 1, 1), pages);
  const last = /^\d{1,9}$/.test(get('onaylandi')) && people.find(({ member }) => member === Number(get('onaylandi')));

  return (
    <>
      <Top current="/uyeler/aktarim" />
      <main className="page">
        <div>
          <h1>Excel listesi</h1>
          <p className="text-sm text-muted">Eski üye dosyasındaki kişiler burada bekler. Sen onaylayana kadar üye sayılmazlar ve mesaj almazlar.</p>
        </div>
        {last && !first && <p role="status" className="rounded-lg bg-green-pale px-3.25 py-2.75 text-sm text-green">{last.firstName} {last.lastName} üye oldu. Listede bekleyen kimse kalmadı.</p>}
        {people.length > 0 && (
          <>
            <nav aria-label="Listenin durumu" className="grid grid-cols-3 gap-3">
              {(Object.keys(WAITING_STATES) as WaitingState[]).map((state) => (
                <Link key={state} href={filter.durum === state ? list.path : addressOf(list.path, { durum: state })} aria-current={filter.durum === state ? 'true' : undefined}
                  className="card gap-0 px-4 py-3 no-underline aria-[current=true]:inset-ring-2 aria-[current=true]:inset-ring-navy">
                  <b className="text-xl tabular-nums">{count(state)}</b><span className="text-sm text-muted">{WAITING_STATES[state]}</span>
                </Link>
              ))}
            </nav>
            {first && mayEdit && <p><Link className="button" href={`/uyeler/aktarim/${first.id}`}>Sıradaki kişiye bak</Link></p>}
            <div className="card gap-3 px-4 py-4">
              <Search {...list} name="ara" label="Ad veya üye numarası" />
              <div className="flex flex-wrap gap-2">
                <Choice {...list} name="durum" label="Durum" options={[['', 'Hepsi'], ...Object.entries(WAITING_STATES)]} />
                <Choice {...list} name="bak" label="Kontrol" options={[['', 'Hepsi'], ['evet', 'Bakılacak nokta var']]} />
              </div>
            </div>
            <p className="text-sm text-muted" role="status">{found.length} kişi bulundu. {Object.values(filter).some(Boolean) && <Link href={list.path}>Filtreyi temizle</Link>}</p>
          </>
        )}
        {found.length > 0 && (
          <ul className="card gap-0 py-2">
            {found.slice((page - 1) * PER_PAGE, page * PER_PAGE).map((person) => (
              <li key={person.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3.5 gap-y-1 border-t border-line py-3 wrap-anywhere first:border-0 sm:grid-cols-[90px_minmax(0,1fr)_auto]">
                <span className="col-span-2 text-sm text-muted tabular-nums sm:col-span-1">{memberNumberText(person.memberNumber)}</span>
                <div>
                  <Link className="inline-flex min-h-6 items-center font-semibold" href={`/uyeler/aktarim/${person.id}`}>{[person.firstName, person.lastName].filter(Boolean).join(' ')}</Link>
                  {doubtsOf(person).length > 0 && <span className="block text-sm text-muted">{doubtsOf(person).length} bakılacak nokta</span>}
                </div>
                <Badge tone={TONE[person.state]}>{WAITING_STATES[person.state]}</Badge>
              </li>
            ))}
          </ul>
        )}
        {pages > 1 && (
          <nav className="links" aria-label="Sayfalar">
            {page > 1 && <Link href={addressOf(list.path, filter, page - 1)}>Önceki</Link>}
            <span>Sayfa {page} / {pages}</span>
            {page < pages && <Link href={addressOf(list.path, filter, page + 1)}>Sonraki</Link>}
          </nav>
        )}
        {mayEdit && (
          <section className="card">
            <div>
              <h2>Listeyi Excel’den al</h2>
              <p className="text-sm text-muted">Önce dosyada ne olduğunu görürsün. Aynı dosyayı yeniden almak zarar vermez: yalnızca yeni kişiler eklenir. Üyeliği devam etmeyenler alınmaz ve dosyanın kendisi saklanmaz.</p>
            </div>
            <ImportForm />
          </section>
        )}
      </main>
    </>
  );
}
