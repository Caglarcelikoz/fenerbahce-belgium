import type { Language } from '@/shared/languages/languages';

// Codes of ISO 3166, and XK for Kosovo. The names come with the system, so there is no list to translate.
const CODES = (
  'AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ ' +
  'DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP ' +
  'KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM ' +
  'PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ ' +
  'UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS XK YE YT ZA ZM ZW'
).split(' ');

export const HOME_COUNTRY = 'BE';

export const isCountry = (code: string) => CODES.includes(code);

const names = new Intl.DisplayNames('tr', { type: 'region' });
export const countryName = (code: string) => names.of(code) ?? code;

const NEARBY = [HOME_COUNTRY, 'NL', 'DE', 'LU', 'FR', 'GB', 'TR'];

/** For the public form: Belgium, the countries people most often come from, then the others by name in this language. */
export function countriesIn(language: Language) {
  const inLanguage = new Intl.DisplayNames(language, { type: 'region' });
  const named = (code: string) => ({ value: code, label: inLanguage.of(code) ?? code });
  return { near: NEARBY.map(named), others: CODES.filter((code) => !NEARBY.includes(code)).map(named).sort((a, b) => a.label.localeCompare(b.label, language)) };
}

/** Belgium first, the others by name. */
export const COUNTRIES = CODES.map((value) => ({ value, label: countryName(value) }))
  .sort((a, b) => Number(b.value === HOME_COUNTRY) - Number(a.value === HOME_COUNTRY) || a.label.localeCompare(b.label, 'tr'));

/** The codes European statistics use, so a map can use them too. */
export const PROVINCES = {
  BE10: 'Brüksel', BE21: 'Antwerpen', BE22: 'Limburg', BE23: 'Oost-Vlaanderen', BE24: 'Vlaams-Brabant', BE25: 'West-Vlaanderen',
  BE31: 'Brabant wallon', BE32: 'Hainaut', BE33: 'Liège', BE34: 'Luxembourg', BE35: 'Namur',
} as const;
export type Province = keyof typeof PROVINCES;
export const isProvince = (code: string): code is Province => Object.hasOwn(PROVINCES, code);

/** As people who speak this language call them. */
export const PROVINCES_IN: Record<Language, Record<Province, string>> = {
  tr: PROVINCES,
  nl: { BE10: 'Brussel', BE21: 'Antwerpen', BE22: 'Limburg', BE23: 'Oost-Vlaanderen', BE24: 'Vlaams-Brabant', BE25: 'West-Vlaanderen', BE31: 'Waals-Brabant', BE32: 'Henegouwen', BE33: 'Luik', BE34: 'Luxemburg', BE35: 'Namen' },
  fr: { BE10: 'Bruxelles', BE21: 'Anvers', BE22: 'Limbourg', BE23: 'Flandre-Orientale', BE24: 'Brabant flamand', BE25: 'Flandre-Occidentale', BE31: 'Brabant wallon', BE32: 'Hainaut', BE33: 'Liège', BE34: 'Luxembourg', BE35: 'Namur' },
  en: { BE10: 'Brussels', BE21: 'Antwerp', BE22: 'Limburg', BE23: 'East Flanders', BE24: 'Flemish Brabant', BE25: 'West Flanders', BE31: 'Walloon Brabant', BE32: 'Hainaut', BE33: 'Liège', BE34: 'Luxembourg', BE35: 'Namur' },
};

/** A province in Belgium, a city elsewhere. Empty while nobody filled it in. */
export function placeText({ country, province, city }: { country?: string | null; province?: string | null; city?: string | null }) {
  const place = province ? PROVINCES[province as Province] : city;
  return [place, country && country !== HOME_COUNTRY && countryName(country)].filter(Boolean).join(', ') || (country ? countryName(country) : '');
}
