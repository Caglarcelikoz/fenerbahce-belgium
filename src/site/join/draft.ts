// What someone typed survives a reload, in this tab on this device only. Numbers of identity cards, files and ticks are never kept.

export const PLACE = 'uye-ol';
const NEVER = ['belgian-number', 'tc-number', 'bylaws', 'privacy', 'website'];

export type Values = Record<string, string>;

export function readDraft(): Values {
  try {
    const saved: unknown = JSON.parse(sessionStorage.getItem(PLACE) ?? '{}');
    return Object.fromEntries(Object.entries(saved as Values).filter(([, value]) => typeof value === 'string'));
  } catch {
    return {}; // the browser keeps nothing, or something else wrote here
  }
}

export function keepDraft(values: Values) {
  try {
    sessionStorage.setItem(PLACE, JSON.stringify(Object.fromEntries(Object.entries(values).filter(([name]) => !NEVER.includes(name)))));
  } catch {
    // Then a reload empties the form.
  }
}

export function dropDraft() {
  try {
    sessionStorage.removeItem(PLACE);
  } catch {
    // Nothing was kept.
  }
}
