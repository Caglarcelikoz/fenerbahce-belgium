import type { Fee, Member, Sponsor, SponsorContribution } from '@/payload-types';
import { dueRows, openPart, type PaymentRow, yearTotals } from '@/portal/payments/list';
import type { SheetOut, Value } from '@/shared/excel/write';
import { FEE_TYPES, type FeeType, GENDERS, STATUS_LABELS } from '@/shared/members/labels';
import { countryName, PROVINCES } from '@/shared/members/places';
import { dayInBelgium, memberStatus } from '@/shared/members/status';
import { PAYMENT_STATES, SAVED_METHODS } from '@/shared/payments/labels';
import { feeOn, minus, sum } from '@/shared/payments/rules';
import { CONTRIBUTION_STATES } from '@/shared/sponsors/contributions';

// What the board can take with it as one Excel file. Identity numbers are never in it.

/** Everything the sheets show; nothing else of a member is read. */
export const EXPORT_FIELDS = {
  firstName: true, lastName: true, memberNumber: true, validUntil: true, deactivatedOn: true, deactivationReason: true, feeType: true, country: true, province: true, city: true, address: true, postalCode: true,
  phone: true, email: true, accountStatus: true, lastSignInAt: true, cardPrinted: true, congressMember: true, congressNumber: true, birthDate: true, gender: true,
} as const;
export type Exported = Pick<Member, 'id' | keyof typeof EXPORT_FIELDS>;
type Contribution = Pick<SponsorContribution, 'sponsor' | 'year' | 'amount' | 'state' | 'paidOn' | 'agreed'>;
export type Everything = { members: Exported[]; payments: PaymentRow[]; fees: Fee[]; sponsors: Pick<Sponsor, 'id' | 'name'>[]; contributions: Contribution[] };

const day = (date: string | null | undefined): Value => (date ? { day: dayInBelgium(date) } : null);
const yes = (value: unknown) => (value ? 'Evet' : 'Hayır');
const PAYING = (Object.keys(FEE_TYPES) as FeeType[]).filter((type) => type !== 'child');

export function sheetsOf({ members, payments, fees, sponsors, contributions }: Everything, now = new Date()): SheetOut[] {
  const rows = members.map((member) => ({ ...member, state: memberStatus(member, now) })).sort((a, b) => (a.memberNumber ?? Infinity) - (b.memberNumber ?? Infinity) || a.id - b.id);
  const [left, current] = [rows.filter(({ state }) => state === 'deactivated'), rows.filter(({ state }) => state !== 'deactivated')];
  const people = new Map(rows.map((member) => [member.id, member]));
  const counted = payments.filter(({ state }) => state !== 'reversed');
  const paidBy = Map.groupBy(counted, ({ member }) => member);
  const fromSponsors = (year: number) => sum(contributions.filter((one) => one.state === 'paid' && one.year === year).map(({ amount }) => amount));
  const totals = new Map(yearTotals(payments).map((total) => [Number(total.year), total]));
  const years = [...new Set([...totals.keys(), ...contributions.filter(({ state }) => state === 'paid').map(({ year }) => year)])].sort((a, b) => b - a);
  const today = dayInBelgium(now);
  const name = ({ firstName, lastName }: Exported) => `${firstName} ${lastName}`.trim();

  return [
    {
      name: 'Özet', title: 'Yıllara göre gelir',
      note: 'Ödeme tarihine göre. Geri alınan ödemeler sayılmaz. Aidattan fazlası destektir. Sponsorlar söz verilen yıla göre, yalnızca ödenenler.',
      rows: [
        ['Yıl', 'Ödeme sayısı', ...PAYING.map((type) => `Aidat: ${FEE_TYPES[type]}`), 'Aidat toplamı', 'Destek', 'Aidat ve destek', 'Banka', 'Nakit', 'Yöntem bilinmiyor', 'Sponsorlar'],
        ...years.map((year) => {
          const total = totals.get(year);
          return [year, total?.count ?? 0, ...PAYING.map((type) => total?.types[type] ?? 0), total?.fee ?? 0, total?.support ?? 0, total?.total ?? 0, total?.bank ?? 0, total?.cash ?? 0, total?.unknown ?? 0, fromSponsors(year)];
        }),
      ],
    },
    {
      name: 'Üyeler', note: `${current.length} kişi. Kimlik numaraları bu dosyada yer almaz.`,
      rows: [
        ['Üye no', 'Ad', 'Soyad', 'Durum', 'Aidat türü', 'Geçerlilik sonu', 'Son ödeme', 'Toplam ödenen (€)', 'Telefon', 'E-posta', 'Sokak ve numara', 'Posta kodu', 'Şehir', 'Bölge', 'Ülke', 'Doğum tarihi', 'Cinsiyet', 'Kongre üyesi', 'Kongre no', 'Kart basıldı'],
        ...current.map((member): Value[] => {
          const paid = paidBy.get(member.id) ?? [];
          const last = paid.filter(({ dayUnknown }) => !dayUnknown).map(({ paidOn }) => paidOn).sort().at(-1);
          return [
            member.memberNumber ?? null, member.firstName, member.lastName, STATUS_LABELS[member.state], FEE_TYPES[member.feeType], member.feeType === 'child' ? null : day(member.validUntil), last ? { day: last } : null, sum(paid.map(({ amount }) => amount)),
            member.phone ?? null, member.email ?? null, member.address ?? null, member.postalCode ?? null, member.city ?? null, member.province ? PROVINCES[member.province] : null, member.country ? countryName(member.country) : null, day(member.birthDate), member.gender ? GENDERS[member.gender] : null,
            yes(member.congressMember), member.congressNumber ?? null, yes(member.cardPrinted),
          ];
        }),
      ],
    },
    {
      name: 'Ödemeler', note: 'Geri alınan ödemeler bu listede yok.',
      rows: [
        ['Ödeme tarihi', 'Yıl', 'Üye no', 'Ad soyad', 'Aidat türü', 'Tutar (€)', 'Aidat (€)', 'Destek (€)', 'Yöntem', 'Durum'],
        ...counted.map((payment): Value[] => {
          const person = people.get(payment.member);
          return [payment.dayUnknown ? null : { day: payment.paidOn }, Number(payment.paidOn.slice(0, 4)), person?.memberNumber ?? null, person ? name(person) : null, FEE_TYPES[payment.feeType], payment.amount, minus(payment.amount, payment.support), payment.support, SAVED_METHODS[payment.method], PAYMENT_STATES[payment.state]];
        }),
      ],
    },
    {
      name: 'Ödemeyenler', note: 'İlk ödemesi beklenen, üyeliği biten veya yakında bitecek üyeler.',
      rows: [
        ['Üye no', 'Ad soyad', 'Durum', 'Geçerlilik sonu', 'Kalan tutar (€)', 'Ödenen kısım (€)', 'Telefon', 'E-posta'],
        ...dueRows(current, now).map((member): Value[] => {
          const open = openPart(payments, member.id);
          return [member.memberNumber ?? null, `${member.firstName} ${member.lastName}`.trim(), STATUS_LABELS[member.state], day(member.validUntil), open?.missing ?? feeOn(fees, member.feeType, today), open?.paid ?? null, member.phone ?? null, member.email ?? null];
        }),
      ],
    },
    {
      name: 'Sponsorlar',
      rows: [
        ['Yıl', 'Sponsor', 'Tutar (€)', 'Durum', 'Ödeme tarihi', 'Karşılığında'],
        ...contributions.map((one): Value[] => [one.year, sponsors.find(({ id }) => id === one.sponsor)?.name ?? null, one.amount, CONTRIBUTION_STATES[one.state], day(one.paidOn), one.agreed ?? null]),
      ],
    },
    {
      name: 'Ayrılanlar', title: 'Üyeliği devam etmeyenler',
      rows: [['Üye no', 'Ad', 'Soyad', 'Ayrılma tarihi', 'Neden'], ...left.map((member): Value[] => [member.memberNumber ?? null, member.firstName, member.lastName, day(member.deactivatedOn), member.deactivationReason ?? null])],
    },
  ];
}
