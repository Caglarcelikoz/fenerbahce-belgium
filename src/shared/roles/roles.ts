// Who may do what. A Role gives one level per area of the portal.

export const LEVELS = ['none', 'view', 'edit'] as const;
export type Level = (typeof LEVELS)[number];
export const LEVEL_LABELS: Record<Level, string> = { none: 'Yok', view: 'Görür', edit: 'Değiştirir' };

export const AREAS = {
  members: 'Üyeler ve başvurular',
  payments: 'Aidat ve ödemeler',
  tickets: 'Maçlar ve biletler',
  door: 'Etkinlik kayıtları ve kapı',
  identity: 'Kimlik belgeleri (hassas)',
  rules: 'Kurallar, form ve mesajlar',
  content: 'İçerik: haber, etkinlik, sayfa, sponsor',
  settings: 'Site ayarları: menü, metin, renk',
  system: 'Kullanıcılar, roller ve kayıtlar',
} as const;
export type Area = keyof typeof AREAS;
export const AREA_NAMES = Object.keys(AREAS) as Area[];

export const ROLES = { administrator: 'Yönetici', 'board-member': 'Yönetim kurulu', 'content-editor': 'İçerik editörü' } as const;
export type Role = keyof typeof ROLES;
/** The administrator role is locked: always every level. */
export const EDITABLE_ROLES = ['board-member', 'content-editor'] as const;
type EditableRole = (typeof EDITABLE_ROLES)[number];

export type RoleLevels = Record<EditableRole, Record<Area, Level>>;

/** Proposed in docs/architecture.md; an administrator can change them. */
export const DEFAULT_LEVELS: RoleLevels = {
  'board-member': { members: 'edit', payments: 'view', tickets: 'edit', door: 'edit', identity: 'view', rules: 'view', content: 'edit', settings: 'none', system: 'none' },
  'content-editor': { members: 'none', payments: 'none', tickets: 'none', door: 'none', identity: 'none', rules: 'none', content: 'edit', settings: 'none', system: 'none' },
};

/** Only administrators edit users, because whoever may could become one, and only they open identity documents (O2). */
export const levelsFor = (area: Area): readonly Level[] => (area === 'system' || area === 'identity' ? ['none', 'view'] : LEVELS);

/** Reads what was saved. Anything missing falls back to the proposal, anything unknown means no access. */
export function readLevels(saved: unknown): RoleLevels {
  const stored = (saved ?? {}) as Partial<Record<string, Partial<Record<string, unknown>>>>;
  const read = (role: EditableRole, area: Area): Level => {
    const value = stored[role]?.[area];
    if (value === undefined) return DEFAULT_LEVELS[role][area];
    return levelsFor(area).find((level) => level === value) ?? 'none';
  };
  return Object.fromEntries(EDITABLE_ROLES.map((role) => [role, Object.fromEntries(AREA_NAMES.map((area) => [area, read(role, area)]))])) as RoleLevels;
}

export function levelOf(user: { role?: string | null; blockedAt?: string | null } | null | undefined, area: Area, levels: RoleLevels): Level {
  if (!user || user.blockedAt) return 'none';
  if (user.role === 'administrator') return 'edit';
  return EDITABLE_ROLES.some((role) => role === user.role) ? levels[user.role as EditableRole][area] : 'none';
}

export const reaches = (level: Level, needed: Exclude<Level, 'none'>) => LEVELS.indexOf(level) >= LEVELS.indexOf(needed);
