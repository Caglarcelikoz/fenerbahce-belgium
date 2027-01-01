// What a visitor allowed to load from other companies, in this browser only. Nothing is written without the tick "remember".

export const PLACE = 'izin';
export const DAYS = 180;
export const COMPANIES = { maps: 'Google Maps', youtube: 'YouTube' } as const;
export type Company = keyof typeof COMPANIES;

type Until = Partial<Record<Company, number>>;
const LONGEST = DAYS * 86_400_000;

/** Only what is still valid. Anything we did not write ourselves counts as no. */
export function valid(saved: string | null, now: number): Until {
  try {
    const found = JSON.parse(saved ?? '{}') as Record<string, unknown> | null;
    return Object.fromEntries((Object.keys(COMPANIES) as Company[]).flatMap((company) => {
      const until = found?.[company];
      return typeof until === 'number' && until > now && until <= now + LONGEST ? [[company, until]] : [];
    }));
  } catch {
    return {};
  }
}

const listeners = new Set<() => void>();

function read(): Until {
  try {
    return valid(localStorage.getItem(PLACE), Date.now());
  } catch {
    return {}; // the browser keeps nothing
  }
}

function write(allowed: Until) {
  try {
    if (Object.keys(allowed).length) localStorage.setItem(PLACE, JSON.stringify(allowed));
    else localStorage.removeItem(PLACE);
  } catch {
    // Then the question comes again next time.
  }
  for (const tell of listeners) tell();
}

export const allowed = (company: Company) => company in read();
export const remember = (company: Company) => write({ ...read(), [company]: Date.now() + LONGEST });
export function withdraw(company: Company) {
  const left = read();
  delete left[company];
  write(left);
}

/** Also hears a change in another tab. */
export function listen(tell: () => void) {
  listeners.add(tell);
  addEventListener('storage', tell);
  return () => {
    listeners.delete(tell);
    removeEventListener('storage', tell);
  };
}
