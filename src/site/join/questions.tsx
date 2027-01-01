import type { Option } from '@/shared/dropdown';
import { type AskedQuestion, fieldOf } from '@/shared/questions/questions';
import type { FormTexts } from '@/shared/applications/texts';
import { Field, Input, Select } from './fields';

type Value = { name: string; label: string; value: string; change: (name: string, value: string) => void; problem?: string };

/** The questions the board added. `field` gives what every field of this form has. */
export const Questions = ({ questions, field, texts }: { questions: AskedQuestion[]; field: (name: string, label: string) => Value; texts: FormTexts }) =>
  questions.map(({ id, kind, label, required, choices, names }) => {
    const props = { ...field(fieldOf(id), label), optional: required ? undefined : texts.joOptional };
    if (kind === 'text') return <Input key={id} {...props} maxLength={200} />;
    if (kind === 'long') return <Field key={id} {...props} wide>{(area) => <textarea {...area} className={`${area.className} min-h-28 py-2.5`} maxLength={2000} value={props.value} onChange={({ currentTarget }) => props.change(props.name, currentTarget.value)} />}</Field>;
    const options: Option[] = kind === 'choice' ? choices.map((choice) => [choice, names[choice]]) : [['yes', texts.joYes], ['no', texts.joNo]];
    // What may stay empty can be emptied again.
    return <Select key={id} {...props} placeholder={texts.joChoose} options={props.optional ? [['', texts.joChoose], ...options] : options} />;
  });
