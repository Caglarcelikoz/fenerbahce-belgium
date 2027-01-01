import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Badge } from '@/portal/badge';
import { tellNewTimeStep } from '@/portal/events/actions';
import { Facts } from '@/portal/facts';
import { Form } from '@/portal/form';
import { backToSourceStep, finishMatchTaskStep } from '@/portal/matches/actions';
import { MatchForm } from '@/portal/matches/form';
import { mayI, payloadClient, requireLevel } from '@/portal/session';
import { Top } from '@/portal/top';
import { Copy } from '@/shared/copy';
import { countForMatch } from '@/shared/events/registrations';
import { LANGUAGE_CODES, LANGUAGES_IN_TURKISH } from '@/shared/languages/languages';
import { typedFrom } from '@/shared/matches/correct';
import { MATCH_STATES, matchName, matchTime, SPORTS, TIME_CHANGED } from '@/shared/matches/labels';
import { factsOf } from '@/shared/matches/take-in';
import { write } from '@/shared/messages/send';

/** The text goes to a group, not to one person. */
const EVERYONE = { tr: 'arkadaşlar', nl: 'iedereen', fr: 'à tous', en: 'everyone' } as const;

export const metadata = { title: 'Maç' };

const FIELDS: Record<string, string> = { kickoff: 'Gün ve saat', home: 'Ev sahibi', away: 'Deplasman takımı', competition: 'Lig veya kupa', venue: 'Yer', homeScore: 'Skor', state: 'Durum' };

export default async function MatchPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireLevel('tickets', 'view');
  const { id } = await params;
  if (!/^\d{1,9}$/.test(id)) notFound();
  const [payload, mayEdit, access] = [await payloadClient(), await mayI('tickets', 'edit'), { user, overrideAccess: false, depth: 0 } as const];
  const [match, { docs: [source] }, { docs: tasks }] = await Promise.all([
    payload.findByID({ collection: 'matches', id: Number(id), disableErrors: true, ...access }),
    payload.find({ collection: 'match-sources', where: { match: { equals: Number(id) } }, sort: '-seenAt', limit: 1, ...access }),
    payload.find({ collection: 'tasks', where: { and: [{ link: { equals: `/maclar/${id}` } }, { done: { equals: false } }] }, sort: 'id', limit: 10, ...access }),
  ]);
  if (!match) notFound();
  const facts = factsOf(match);
  const corrected = ((match.corrected as string[] | null) ?? []).filter((name) => name in FIELDS);
  const given = source && typedFrom(factsOf(source.data as object));
  const says: Record<string, string> = given ? { ...given, kickoff: matchTime(factsOf(source.data as object)), homeScore: given.homeScore && `${given.homeScore}-${given.awayScore}`, state: MATCH_STATES[factsOf(source.data as object).state] } : {};
  const messages = tasks.some(({ title }) => title.startsWith(TIME_CHANGED))
    ? await Promise.all(LANGUAGE_CODES.map(async (language) => ({ language, text: (await write(payload, 'matchTimeChanged', language, { ad: EVERYONE[language], mac: matchName(facts), tarih: matchTime(facts, language) })).text })))
    : [];
  const registered = messages.length && mayEdit && (await mayI('door', 'edit')) ? await countForMatch(payload, match.id) : 0;
  return (
    <>
      <Top current="/maclar" />
      <main className="page">
        <p className="links"><Link href="/maclar">← Maçlar</Link></p>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="wrap-anywhere">
            <h1>{matchName(facts)}{facts.state === 'played' && ` ${facts.homeScore}-${facts.awayScore}`}</h1>
            <p className="text-muted">{matchTime(facts)} · {facts.competition} · {SPORTS[match.sport]}</p>
          </div>
          <span className="flex flex-wrap gap-1.5">
            <Badge tone={facts.state === 'played' ? 'good' : facts.state === 'scheduled' ? 'plain' : 'stop'}>{MATCH_STATES[facts.state]}</Badge>
            {match.hidden && <Badge tone="plain">Gizli</Badge>}
          </span>
        </div>
        {tasks.map(({ id: task, title }) => (
          <section key={task} className="card border-[#E0B400]">
            <h2>{title}</h2>
            {title.startsWith(TIME_CHANGED) && (
              <>
                <p className="text-sm text-muted">Yeni zaman: {matchTime(facts)}. Hiçbir mesaj kendiliğinden gitmez. Bu metni kopyalayıp gönderebilirsin.</p>
                {registered > 0 && (
                  <div className="grid gap-2">
                    <p>Bu maçın etkinliklerine {registered} kayıt var. Etkinliğin kendi saati de değiştiyse önce onu düzelt.</p>
                    <Form action={tellNewTimeStep} button="Kayıtlı olanlara gönder" quiet><input type="hidden" name="id" value={match.id} /></Form>
                  </div>
                )}
                <ul className="grid gap-3">
                  {messages.map(({ language, text }) => (
                    <li key={language} className="grid gap-2 rounded-lg bg-back p-3.5">
                      <p className="text-sm whitespace-pre-line" lang={language}>{text}</p>
                      <div><Copy text={text} label="Kopyala" done="Kopyalandı" about={LANGUAGES_IN_TURKISH[language]} className="bg-white text-navy inset-ring-[1.5px] inset-ring-edge" /></div>
                    </li>
                  ))}
                </ul>
              </>
            )}
            {mayEdit && <Form action={finishMatchTaskStep} button="Tamamlandı"><input type="hidden" name="id" value={match.id} /><input type="hidden" name="title" value={title} /></Form>}
          </section>
        ))}
        <section className="card">
          <div>
            <h2>{mayEdit ? 'Bilgiler ve düzeltme' : 'Bilgiler'}</h2>
            <p className="text-sm text-muted">{source ? 'Bu maç otomatik gelir. Değiştirdiğin alan senin yazdığın gibi kalır, diğerleri güncellenmeye devam eder.' : 'Bu maçı yönetim ekledi. Maçtan sonra siteden kendiliğinden kalkar; sonuç yazman gerekmez.'}</p>
          </div>
          {mayEdit ? <MatchForm first={typedFrom(facts)} match={{ id: match.id, hidden: match.hidden, note: match.note ?? '' }} /> : <Facts facts={[['Yer', facts.venue], ['Not', match.note]]} />}
        </section>
        {corrected.length > 0 && (
          <section className="card">
            <h2>Yönetimin düzelttikleri</h2>
            <ul>{corrected.map((name) => <li key={name} className="border-t border-line py-2 first:border-0"><b>{FIELDS[name]}</b><span className="block text-sm text-muted">Kaynak: {says[name] || 'boş'}</span></li>)}</ul>
            {mayEdit && <Form action={backToSourceStep} button="Kaynağa geri dön" quiet><input type="hidden" name="id" value={match.id} /></Form>}
          </section>
        )}
      </main>
    </>
  );
}
