import type { Field } from 'payload';
import { optionsOf } from '@/shared/members/labels';
import { QUESTION_KINDS } from '@/shared/questions/questions';
import { translated } from './site';

export const questionsField = (description: string): Field => ({
  name: 'questions', label: 'Ek sorular', type: 'array', labels: { singular: 'Soru', plural: 'Sorular' }, maxRows: 15,
  admin: { initCollapsed: true, description, components: { RowLabel: { path: '/portal/cms/menu-row#MenuRow', clientProps: { name: 'Soru' } } } },
  fields: [
    translated({ name: 'label', label: 'Soru', maxLength: 200 }),
    { name: 'kind', label: 'Tür', type: 'select', required: true, defaultValue: 'text', options: optionsOf(QUESTION_KINDS) },
    {
      name: 'choices', label: 'Seçenekler', type: 'array', labels: { singular: 'Seçenek', plural: 'Seçenekler' }, maxRows: 30,
      admin: { condition: (_, row) => row?.kind === 'choice' },
      validate: (value: unknown, { siblingData }: { siblingData: { kind?: string } }) => siblingData.kind !== 'choice' || (Array.isArray(value) && value.length > 1) || 'En az iki seçenek ekle.',
      fields: [translated({ name: 'label', label: 'Seçenek', maxLength: 100 })],
    } as Field,
    { name: 'required', label: 'Zorunlu', type: 'checkbox', defaultValue: false },
    { name: 'visible', label: 'Formda görünsün', type: 'checkbox', defaultValue: true },
  ],
});
