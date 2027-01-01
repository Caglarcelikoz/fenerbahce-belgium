import type { Metadata } from 'next';
import Link from 'next/link';
import { LANGUAGE_CODES, LOCALES } from '@/shared/languages/languages';
import { isSport } from '@/shared/matches/correct';
import { type Sport, SPORTS } from '@/shared/matches/labels';
import { contentTexts, shell, siteLanguage } from '@/site/content';
import { MatchRow } from '@/site/matches/match-row';
import { matches, type ShownMatch } from '@/site/matches/read';
import { pageMetadata } from '@/site/metadata';

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

const FIRST = 6;
/** Above the columns of the table: played, difference, points. */
const SHORT = { tr: ['O', '+/-', 'P'], nl: ['G', '+/-', 'Ptn'], fr: ['J', '+/-', 'Pts'], en: ['P', '+/-', 'Pts'] } as const;
const NAMES = { football: 'maFootball', basketball: 'maBasketball', volleyball: 'maVolleyball', other: 'maOther' } as const;

export async function generateMetadata(): Promise<Metadata> {
  const language = await siteLanguage();
  const [texts, { name }] = await Promise.all([contentTexts(language), shell(language)]);
  return pageMetadata({ path: '/maclar', language, languages: LANGUAGE_CODES, title: texts.maTitle, description: texts.maText, siteName: name });
}

export default async function MatchesPage({ searchParams }: Props) {
  const [language, { brans }] = [await siteLanguage(), await searchParams];
  const sport: Sport | '' = typeof brans === 'string' && isSport(brans) ? brans : '';
  const [texts, { coming, results, sports, table }] = await Promise.all([contentTexts(language), matches(sport)]);
  const rows = (list: ShownMatch[]) => <ul>{list.map((match) => <li key={match.id} className="border-b border-navy/20 last:border-0"><MatchRow match={match} texts={texts} language={language} /></li>)}</ul>;
  const choices = [['', texts.maAll], ...(Object.keys(SPORTS) as Sport[]).filter((one) => sports.includes(one)).map((one) => [one, texts[NAMES[one]]])];
  const shownTable = table && (!sport || sport === 'football') ? table : null;
  return (
    <main id="content" className="row-start-3 px-side py-[clamp(28px,5vw,60px)]">
      <div className="mx-auto grid max-w-290 grid-cols-1 gap-8">
        <div className="grid gap-3">
          <h1>{texts.maTitle}</h1>
          <p className="max-w-[60ch] text-lg">{texts.maText}</p>
        </div>
        {choices.length > 2 && (
          <nav className="flex flex-wrap gap-x-6" aria-label={texts.maSport}>
            {choices.map(([value, label]) => <Link key={value} className="inline-flex min-h-11 items-center border-b-4 border-transparent font-semibold no-underline hover:border-navy aria-[current=true]:border-yellow" href={`/${language}/maclar${value && `?brans=${value}`}`} prefetch={false} scroll={false} aria-current={value === sport ? 'true' : undefined}>{label}</Link>)}
          </nav>
        )}
        <div className={`grid grid-cols-1 items-start gap-x-12 gap-y-10 ${shownTable ? 'lg:grid-cols-[minmax(0,1fr)_380px]' : ''}`}>
          <div className="grid grid-cols-1 gap-10">
            <section aria-labelledby="coming">
              <h2 id="coming" className="border-b-4 border-yellow pb-2 font-display text-[32px]/none font-extrabold">{texts.maComing}</h2>
              {coming.length ? rows(coming.slice(0, FIRST)) : <p className="pt-4 text-lg">{texts.maEmpty}</p>}
              {coming.length > FIRST && <details><summary className="flex min-h-11 cursor-pointer items-center font-semibold underline underline-offset-4">{texts.maMore} ({coming.length - FIRST})</summary>{rows(coming.slice(FIRST))}</details>}
            </section>
            {results.length > 0 && (
              <section aria-labelledby="results">
                <h2 id="results" className="border-b-4 border-yellow pb-2 font-display text-[32px]/none font-extrabold">{texts.maResults}</h2>
                {rows(results)}
              </section>
            )}
          </div>
          {shownTable && (
            <section aria-labelledby="table" className="rounded-xl bg-navy p-5 text-white">
              <h2 id="table" className="pb-3 font-display text-[32px]/none font-extrabold">{texts.maTable}</h2>
              <table className="w-full border-collapse text-sm tabular-nums">
                <thead>
                  <tr className="text-left text-soft">
                    <th scope="col" className="py-2 pl-2 font-normal">#</th><th scope="col" className="px-2 font-normal">{texts.maTeam}</th>
                    {(['maPlayed', 'maDifference', 'maPoints'] as const).map((key, i) => <th key={key} scope="col" className="px-2 text-right font-normal"><abbr title={texts[key]} aria-label={texts[key]} className="no-underline">{SHORT[language][i]}</abbr></th>)}
                  </tr>
                </thead>
                <tbody>
                  {shownTable.rows.map(({ rank, team, played, difference, points, own }) => (
                    <tr key={team} className={own ? 'bg-yellow font-bold text-navy' : 'border-t border-white/20'} aria-current={own ? 'true' : undefined}>
                      <td className="py-2 pl-2">{rank}</td><th scope="row" className={`px-2 text-left wrap-anywhere ${own ? 'font-bold' : 'font-normal'}`}>{team}</th>
                      <td className="px-2 text-right">{played}</td><td className="px-2 text-right">{difference > 0 ? `+${difference}` : difference}</td><td className="px-2 text-right font-bold">{points}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="pt-3 text-sm text-soft">{texts.maUpdated}: <time dateTime={shownTable.at}>{new Intl.DateTimeFormat(LOCALES[language], { dateStyle: 'short', timeStyle: 'short', timeZone: 'Europe/Brussels' }).format(new Date(shownTable.at))}</time></p>
            </section>
          )}
        </div>
      </div>
    </main>
  );
}
