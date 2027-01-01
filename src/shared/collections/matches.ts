import type { Access, CollectionConfig, Field } from 'payload';
import { levelFor, may, nobody } from '@/shared/access';
import { MATCH_STATES, SOURCES, SPORTS } from '@/shared/matches/labels';
import { optionsOf } from '@/shared/members/labels';
import { refreshSite, siteGlobal } from './site';

const closed = { create: nobody, update: nobody, delete: nobody };
/** News can point to a match, so who writes news sees the list. */
const boardOrEditor: Access = async ({ req }) => (await levelFor(req, 'tickets')) !== 'none' || (await levelFor(req, 'content')) !== 'none';
const score = (name: string, label: string): Field => ({ name, label, type: 'number', min: 0 });

/**
 * A game of Fenerbahçe, with our own id; nothing else ever refers to the id of a source (ADR 0003). The columns hold what
 * is true now: what the source says, or the board where `corrected` names the field. Written by `shared/matches` and the page Maçlar.
 */
export const Matches: CollectionConfig = {
  slug: 'matches',
  labels: { singular: 'Maç', plural: 'Maçlar' },
  defaultSort: '-kickoff',
  admin: { hidden: true, useAsTitle: 'title' }, // has its own page
  custom: { area: 'tickets' },
  access: { ...closed, read: boardOrEditor },
  hooks: { afterChange: [refreshSite], afterDelete: [refreshSite] },
  fields: [
    { name: 'title', label: 'Maç', type: 'text', required: true },
    { name: 'sport', label: 'Branş', type: 'select', required: true, options: optionsOf(SPORTS) },
    { name: 'kickoff', label: 'Başlangıç', type: 'date', required: true, index: true },
    { name: 'timeKnown', label: 'Saati belli', type: 'checkbox', required: true, defaultValue: true },
    { name: 'home', label: 'Ev sahibi', type: 'text', required: true },
    { name: 'away', label: 'Deplasman takımı', type: 'text', required: true },
    { name: 'competition', label: 'Lig veya kupa', type: 'text', required: true },
    { name: 'venue', label: 'Yer', type: 'text' },
    score('homeScore', 'Ev sahibinin skoru'),
    score('awayScore', 'Deplasman takımının skoru'),
    { name: 'state', label: 'Durum', type: 'select', required: true, defaultValue: 'scheduled', options: optionsOf(MATCH_STATES) },
    { name: 'corrected', label: 'Yönetimin düzelttikleri', type: 'json' },
    { name: 'hidden', label: 'Gizli', type: 'checkbox', required: true, defaultValue: false },
    { name: 'note', label: 'Not', type: 'textarea', access: { read: async ({ req }) => (await levelFor(req, 'tickets')) !== 'none' } },
  ],
};

/** Under which id a source knows a match, and what it said last. Without a match the board still has to say which one it is. */
export const MatchSources: CollectionConfig = {
  slug: 'match-sources',
  labels: { singular: 'Maç kaynağı', plural: 'Maç kaynakları' },
  admin: { hidden: true },
  custom: { area: 'tickets' },
  access: { ...closed, read: may('tickets', 'view') },
  indexes: [{ fields: ['source', 'externalId'], unique: true }],
  fields: [
    { name: 'match', type: 'relationship', relationTo: 'matches', index: true },
    { name: 'source', type: 'select', required: true, options: Object.entries(SOURCES).map(([value, { label }]) => ({ value, label })) },
    { name: 'externalId', type: 'text', required: true },
    { name: 'data', type: 'json', required: true },
    { name: 'seenAt', type: 'date' },
    { name: 'missing', type: 'checkbox', defaultValue: false },
  ],
};

const ours = { access: { create: nobody, update: nobody } };
const time = (name: string, label: string): Field => ({ name, label, type: 'date', ...ours, admin: { readOnly: true, date: { pickerAppearance: 'dayAndTime', displayFormat: 'dd.MM.yyyy HH:mm' } } });

/** The switch of the source, and the last tables. The row is there from the start, see the migration. */
export const MatchSource = siteGlobal('settings', {
  slug: 'match-source',
  label: 'Maç kaynağı',
  admin: { group: 'Site ayarları', description: 'Futbol maçları, Süper Lig ve o sezonki Avrupa kupasının puan durumu günde birkaç kez ESPN’den, EuroLeague basketbol maçları euroleague.net’ten alınır. ESPN otomatik kullanıma izin vermiyor; bir uyarı gelirse burada hemen kapat.' },
  fields: [
    { name: 'active', label: 'Maçları otomatik al', type: 'checkbox', defaultValue: true, admin: { description: 'Kapatınca maçlar artık güncellenmez ve puan durumu siteden kalkar. Maçlar kalır; değişiklikleri elle girersin.' } },
    { type: 'row', fields: [time('checkedAt', 'Son deneme'), time('succeededAt', 'Son başarılı güncelleme')] },
    { name: 'standings', type: 'json', ...ours, admin: { hidden: true } },
    { name: 'standingsAt', type: 'date', ...ours, admin: { hidden: true } },
    { name: 'europe', type: 'json', ...ours, admin: { hidden: true } },
    { name: 'europeAt', type: 'date', ...ours, admin: { hidden: true } },
  ],
});
