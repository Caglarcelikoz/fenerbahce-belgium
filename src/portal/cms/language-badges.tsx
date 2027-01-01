import { textStates } from '@/shared/languages/states';

const WORDS = { published: 'yayında', draft: 'taslak', missing: 'eksik' } as const;

const SIGNS = { published: '✓', draft: 'taslak', missing: '–' } as const;

/** `open` leaves out the languages that are done. In a list the signs take less room. */
export function LanguageBadges({ doc, open, short }: { doc: Parameters<typeof textStates>[0]; open?: boolean; short?: boolean }) {
  return (
    <span className="cms-badges" data-short={short}>
      {textStates(doc).filter(([, state]) => !open || state !== 'published').map(([code, state]) => <span key={code} data-state={state}>{code.toUpperCase()} {short ? <><span aria-hidden="true">{SIGNS[state]}</span><i>{WORDS[state]}</i></> : WORDS[state]}</span>)}
    </span>
  );
}
