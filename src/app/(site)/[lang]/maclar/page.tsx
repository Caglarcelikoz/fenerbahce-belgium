import type { Metadata } from 'next';
import Link from 'next/link';
import { LANGUAGE_CODES } from '@/shared/languages/languages';
import { isSport } from '@/shared/matches/correct';
import { competitionIn, type Sport, SPORTS } from '@/shared/matches/labels';
import { contentTexts, shell, siteLanguage } from '@/site/content';
import { MatchRow } from '@/site/matches/match-row';
import { LeagueTable } from '@/site/matches/league-table';
import { matches, type ShownMatch } from '@/site/matches/read';
import { pageMetadata } from '@/site/metadata';

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

const FIRST = 6;
const NAMES = { football: 'maFootball', basketball: 'maBasketball', volleyball: 'maVolleyball', other: 'maOther' } as const;

export async function generateMetadata(): Promise<Metadata> {
  const language = await siteLanguage();
  const [texts, { name }] = await Promise.all([contentTexts(language), shell(language)]);
  return pageMetadata({ path: '/maclar', language, languages: LANGUAGE_CODES, title: texts.maTitle, description: texts.maText, siteName: name });
}

export default async function MatchesPage({ searchParams }: Props) {
  const [language, { brans }] = [await siteLanguage(), await searchParams];
  const sport: Sport | '' = typeof brans === 'string' && isSport(brans) ? brans : '';
  const [texts, { coming, results, sports, table, europe }] = await Promise.all([contentTexts(language), matches(sport)]);
  const rows = (list: ShownMatch[]) => <ul>{list.map((match) => <li key={match.id} className="border-b border-navy/20 last:border-0"><MatchRow match={match} texts={texts} language={language} /></li>)}</ul>;
  const choices = [['', texts.maAll], ...(Object.keys(SPORTS) as Sport[]).filter((one) => sports.includes(one)).map((one) => [one, texts[NAMES[one]]])];
  const [league, cup] = !sport || sport === 'football' ? [table, europe] : [];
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
        <div className={`grid grid-cols-1 items-start gap-x-12 gap-y-10 ${league || cup ? 'lg:grid-cols-[minmax(0,1fr)_380px]' : ''}`}>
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
          {(league || cup) && (
            <div className="grid grid-cols-1 gap-6">
              {league && <LeagueTable id="table" title={texts.maTable} {...league} texts={texts} language={language} />}
              {cup && <LeagueTable id="europe" title={texts.maStandings.replace('{competition}', competitionIn(cup.competition, language))} {...cup} around texts={texts} language={language} />}
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
