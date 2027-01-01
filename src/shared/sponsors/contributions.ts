import { minus, readAmount, sum } from '@/shared/payments/rules';

export const CONTRIBUTION_STATES = { pledged: 'Söz verildi', paid: 'Ödendi', cancelled: 'İptal' } as const;
export type ContributionState = keyof typeof CONTRIBUTION_STATES;

const isDay = (day: string) => /^20\d\d-\d\d-\d\d$/.test(day) && !Number.isNaN(Date.parse(day)) && new Date(day).toISOString().startsWith(day);

/** The form of the board and the server use the same rules. */
export function readContribution(typed: (name: string) => string, today: string) {
  const problems: Record<string, string> = {};
  const [year, amount, state, day] = [Number(typed('year')), readAmount(typed('amount')), typed('state') as ContributionState, typed('paidOn')];
  if (!/^[1-9]\d{0,8}$/.test(typed('sponsor'))) problems.sponsor = 'Bir sponsor seç.';
  if (!/^20\d\d$/.test(typed('year'))) problems.year = 'Yılı 2027 gibi yaz.';
  if (!amount) problems.amount = 'Tutarı 500 veya 500,50 gibi yaz.';
  if (!Object.hasOwn(CONTRIBUTION_STATES, state)) problems.state = 'Bir durum seç.';
  if (state === 'paid' && !isDay(day)) problems.paidOn = 'Ödeme tarihini seç.';
  else if (state === 'paid' && day > today) problems.paidOn = 'Bugünden sonraki bir gün seçilemez.';
  return { problems, data: { sponsor: Number(typed('sponsor')), year, amount: amount ?? 0, state, paidOn: state === 'paid' ? day : null, agreed: typed('agreed').slice(0, 200) || null } };
}

type Row = { year: number; amount: number; state: ContributionState };

/** Newest year first. `open` is what was promised and has not come in. */
export function contributionTotals(rows: Row[]) {
  return [...new Set(rows.map(({ year }) => year))].sort((a, b) => b - a).map((year) => {
    const of = (...states: ContributionState[]) => sum(rows.filter((row) => row.year === year && states.includes(row.state)).map(({ amount }) => amount));
    const [pledged, paid] = [of('pledged', 'paid'), of('paid')];
    return { year, pledged, paid, open: minus(pledged, paid), cancelled: of('cancelled') };
  });
}
