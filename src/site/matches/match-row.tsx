import { type Language, LOCALES } from '@/shared/languages/languages';
import { plain } from '@/shared/members/names';
import { competitionIn, timeInBelgium } from '@/shared/matches/labels';
import type { ContentTexts } from '@/shared/site-settings/content-texts';
import type { ShownMatch } from './read';

const isOurs = (name: string) => plain(name).includes('fenerbahce');

/** One line: the day and hour, both teams with the score once played, and which competition. */
export function MatchRow({ match, texts, language }: { match: ShownMatch; texts: ContentTexts; language: Language }) {
  const { kickoff, timeKnown, home, away, homeScore, awayScore, state, venue, competition } = match;
  const day = new Intl.DateTimeFormat(LOCALES[language], { weekday: 'short', day: 'numeric', month: 'long', timeZone: 'Europe/Brussels' }).format(new Date(kickoff));
  const off = state === 'postponed' ? texts.maPostponed : state === 'cancelled' ? texts.maCancelled : '';
  const teams = [[home, homeScore], [away, awayScore]] as const;
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-5 gap-y-1.5 py-4 sm:grid-cols-[150px_minmax(0,1fr)_auto]">
      <p className="text-sm max-sm:row-start-1"><time dateTime={kickoff}><b className="font-semibold">{day}</b><span className="max-sm:before:content-['_·_'] sm:block">{off || (timeKnown ? timeInBelgium(kickoff) : texts.maUnknown)}</span></time></p>
      <div className={`grid gap-0.5 font-display max-sm:col-span-2 max-sm:row-start-2 text-[25px]/[1.1] font-extrabold wrap-anywhere ${off ? 'line-through' : ''}`}>
        {teams.map(([name, score], i) => (
          <p key={i} className="flex items-baseline justify-between gap-4">
            <span className={isOurs(name) ? 'shadow-[inset_0_-.35em_var(--yellow)]' : ''}>{name}</span>
            {score !== null && <span className="tabular-nums">{score}</span>}
          </p>
        ))}
      </div>
      <p className="grid justify-items-end text-right text-sm max-sm:row-start-1 max-sm:self-start sm:w-44"><span className="font-semibold">{competitionIn(competition, language)}</span>{venue && <span className="max-sm:hidden">{venue}</span>}</p>
    </div>
  );
}
