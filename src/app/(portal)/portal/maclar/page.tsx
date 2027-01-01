import Link from 'next/link';
import type { Where } from 'payload';
import { Badge } from '@/portal/badge';
import { Choice } from '@/portal/filters';
import { Form } from '@/portal/form';
import { linkSourceStep, refreshMatchesStep } from '@/portal/matches/actions';
import { Select } from '@/portal/select';
import { mayI, payloadClient, requireLevel } from '@/portal/session';
import { Top } from '@/portal/top';
import { isSport } from '@/shared/matches/correct';
import { MATCH_STATES, matchName, matchTime, MATCHES_SILENT, SOURCES, SPORTS } from '@/shared/matches/labels';
import { pair } from '@/shared/matches/pair';
import { factsOf, freeMatches } from '@/shared/matches/take-in';
import { isSilent } from '@/shared/source-state';

export const metadata = { title: 'Maçlar' };

const time = new Intl.DateTimeFormat('tr-TR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Europe/Brussels' });

export default async function MatchesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await requireLevel('tickets', 'view');
  const [payload, mayEdit, maySet, query] = [await payloadClient(), await mayI('tickets', 'edit'), await mayI('settings', 'view'), await searchParams];
  const filter = { zaman: query.zaman === 'gecmis' ? 'gecmis' : '', brans: typeof query.brans === 'string' && isSport(query.brans) ? query.brans : '' };
  const past = filter.zaman === 'gecmis';
  const access = { user, overrideAccess: false, depth: 0 } as const;
  const border = new Date(new Date().getTime() - 3 * 3_600_000).toISOString(); // a match of today stays on top until it is over
  const where: Where = { and: [{ kickoff: past ? { less_than: border } : { greater_than_equal: border } }, ...(filter.brans ? [{ sport: { equals: filter.brans } }] : [])] };
  const [{ docs: matches }, { docs: open }, source] = await Promise.all([
    payload.find({ collection: 'matches', where, sort: past ? '-kickoff' : 'kickoff', limit: 200, ...access }),
    payload.find({ collection: 'match-sources', where: { match: { exists: false } }, sort: 'id', pagination: false, ...access }),
    payload.findGlobal({ slug: 'match-source', depth: 0 }),
  ]);
  const doubts = open.length && mayEdit ? await Promise.all(open.map(async ({ id, source: name, data }) => {
    const [facts, free] = [factsOf(data as object), await freeMatches(payload, name)];
    const hit = pair(facts, SOURCES[name].sport, free);
    const alike = hit && ('match' in hit ? [hit.match] : hit.doubt);
    return { id, facts, alike: free.filter((one) => alike?.includes(one.id)) };
  })) : [];
  const silent = isSilent(source, new Date());
  const list = { path: '/maclar', filter };
  return (
    <>
      <Top current="/maclar" />
      <main className="page">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1>Maçlar</h1>
            <p className={`text-sm ${silent ? 'font-semibold text-red' : 'text-muted'}`}>
              {!source.active ? 'Otomatik güncelleme kapalı. Maçları elle düzeltebilirsin.' : silent ? MATCHES_SILENT : source.succeededAt ? `Futbol ve EuroLeague otomatik gelir. Son güncelleme: ${time.format(new Date(source.succeededAt))}.` : 'Maçlar henüz alınmadı.'}
              {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- Payload has its own root layout, so this is always a full page load */}
              {maySet && <> <a href="/cms/globals/match-source">Kaynak ayarı</a></>}
            </p>
          </div>
          {mayEdit && <div className="flex flex-wrap items-start gap-2.5">{source.active && <Form action={refreshMatchesStep} button="Şimdi güncelle" quiet />}<Link className="button" href="/maclar/yeni">Elle maç ekle</Link></div>}
        </div>
        {doubts.map(({ id, facts, alike }) => (
          <section key={id} className="card border-[#E0B400]">
            <div>
              <h2>Bu maç listede var mı?</h2>
              <p>Kaynaktan gelen maç: <b>{matchName(facts)}</b>, {facts.competition}, {matchTime(facts)}</p>
            </div>
            <Form action={linkSourceStep} button="Kaydet">
              <input type="hidden" name="id" value={id} />
              <Select name="match" label="Aynı maç" required placeholder="Seç" options={[...alike.map((one): [string, string] => [String(one.id), `${matchName(one)}, ${one.competition}, ${matchTime(one)}`]), ['new', 'Hayır, bu başka bir maç']]} />
            </Form>
          </section>
        ))}
        <div className="flex flex-wrap gap-2">
          <Choice {...list} name="zaman" label="Zaman" options={[['', 'Gelecek maçlar'], ['gecmis', 'Geçmiş maçlar']]} />
          <Choice {...list} name="brans" label="Branş" options={[['', 'Hepsi'], ...Object.entries(SPORTS)]} />
        </div>
        {matches.length === 0 ? <p className="text-sm text-muted">Burada maç yok.</p> : (
          <ul className="card gap-0 py-2">
            {matches.map((match) => (
              <li key={match.id} className="grid items-center gap-x-4 gap-y-1 border-t border-line py-3 wrap-anywhere first:border-0 sm:grid-cols-[minmax(0,1fr)_auto]">
                <div>
                  <Link className="inline-flex min-h-6 items-center font-semibold" href={`/maclar/${match.id}`}>{matchName(match)}{match.state === 'played' && ` ${match.homeScore}-${match.awayScore}`}</Link>
                  <span className="block text-sm text-muted">{matchTime(match)} · {match.competition}{match.sport !== 'football' && ` · ${SPORTS[match.sport]}`}</span>
                </div>
                <span className="flex flex-wrap gap-1.5">
                  {(match.state === 'postponed' || match.state === 'cancelled') && <Badge tone="stop">{MATCH_STATES[match.state]}</Badge>}
                  {((match.corrected as string[] | null) ?? []).length > 0 && <Badge tone="wait">Düzeltildi</Badge>}
                  {match.hidden && <Badge tone="plain">Gizli</Badge>}
                </span>
              </li>
            ))}
          </ul>
        )}
      </main>
    </>
  );
}
