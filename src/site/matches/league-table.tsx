import { type Language, LOCALES } from '@/shared/languages/languages';
import type { TableRow } from '@/shared/matches/espn';
import type { contentTexts } from '@/site/content';

type Props = { id: string; title: string; rows: TableRow[]; at: string; /** First only the clubs near us, the rest on request. */ around?: boolean; texts: Awaited<ReturnType<typeof contentTexts>>; language: Language };

/** Above the columns: played, difference, points. */
const SHORT = { tr: ['O', '+/-', 'P'], nl: ['G', '+/-', 'Ptn'], fr: ['J', '+/-', 'Pts'], en: ['P', '+/-', 'Pts'] } as const;
const NEAR = 5;

export function LeagueTable({ id, title, rows, at, around, texts, language }: Props) {
  const start = Math.max(0, Math.min(rows.findIndex(({ own }) => own) - Math.floor(NEAR / 2), rows.length - NEAR));
  const table = (shown: TableRow[]) => (
    <table className="w-full border-collapse text-sm tabular-nums" aria-labelledby={id}>
      <thead>
        <tr className="text-left text-soft">
          <th scope="col" className="w-10 py-2 pl-2 font-normal">#</th><th scope="col" className="px-2 font-normal">{texts.maTeam}</th>
          {(['maPlayed', 'maDifference', 'maPoints'] as const).map((key, i) => <th key={key} scope="col" className="px-2 text-right font-normal"><abbr title={texts[key]} aria-label={texts[key]} className="no-underline">{SHORT[language][i]}</abbr></th>)}
        </tr>
      </thead>
      <tbody>
        {shown.map(({ rank, team, played, difference, points, own }) => (
          <tr key={team} className={own ? 'bg-yellow font-bold text-navy' : 'border-t border-white/20'} aria-current={own ? 'true' : undefined}>
            <td className="py-2 pl-2">{rank}</td><th scope="row" className={`px-2 text-left wrap-anywhere ${own ? 'font-bold' : 'font-normal'}`}>{team}</th>
            <td className="px-2 text-right">{played}</td><td className="px-2 text-right">{difference > 0 ? `+${difference}` : difference}</td><td className="px-2 text-right font-bold">{points}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
  return (
    <section aria-labelledby={id} className="group rounded-xl bg-navy p-5 text-white">
      <h2 id={id} className="pb-3 font-display text-[32px]/none font-extrabold">{title}</h2>
      {around ? (
        <>
          <div className="group-has-[details[open]]:hidden">{table(rows.slice(start, start + NEAR))}</div>
          <details><summary className="flex min-h-11 cursor-pointer items-center font-semibold underline underline-offset-4">{texts.maWholeTable} ({rows.length})</summary>{table(rows)}</details>
        </>
      ) : table(rows)}
      <p className="pt-3 text-sm text-soft">{texts.maUpdated}: <time dateTime={at}>{new Intl.DateTimeFormat(LOCALES[language], { dateStyle: 'short', timeStyle: 'short', timeZone: 'Europe/Brussels' }).format(new Date(at))}</time></p>
    </section>
  );
}
