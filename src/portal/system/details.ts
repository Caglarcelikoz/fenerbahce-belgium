import type { CollectionConfig } from 'payload';
import { NUMBER_KINDS } from '@/shared/identity/numbers';
import { AREAS, LEVEL_LABELS, ROLES } from '@/shared/roles/roles';

type Fields = { name: string; label?: unknown }[];
const names: Record<string, string> = { ...ROLES, ...AREAS, ...LEVEL_LABELS, role: 'Rol', 'identity-copy': 'Kimlik fotokopisi', ...NUMBER_KINDS };

/** Turns what the log stores (`board-member.payments:view>edit`, `lastName`) into Turkish. */
export function describe(details: string | null | undefined, fields: Fields | CollectionConfig['fields'] = []): string {
  const label = (name: string) => {
    const field = (fields as Fields).find((candidate) => candidate.name === name);
    return names[name] ?? (typeof field?.label === 'string' ? field.label : name);
  };
  return (details ?? '').split(',').filter(Boolean).map((part) => {
    const [what, change] = part.split(':');
    const subject = what.split('.').map(label).join(', ');
    return change ? `${subject}: ${change.split('>').map(label).join(' → ')}` : subject;
  }).join('; ');
}
