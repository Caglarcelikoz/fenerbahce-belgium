import { Dropdown, type Look, type Option } from '@/shared/dropdown';
import { FIELD } from '@/site/member/field';

type Shared = { name: string; label: string; hint?: string; /** Behind the label, for what may stay empty. */ optional?: string; problem?: string; wide?: boolean };

/** Label, explanation and mistake around one field, all read out together with it. */
export function Field({ name, label, hint, optional, problem, wide, children }: Shared & { children: (field: { id: string; name: string; className: string; 'aria-describedby': string | undefined; 'aria-invalid': true | undefined }) => React.ReactNode }) {
  const said = [hint && `${name}-hint`, problem && `${name}-problem`].filter(Boolean).join(' ') || undefined;
  return (
    <div className={`grid content-start gap-1.5 ${wide ? 'sm:col-span-2' : ''}`}>
      <label htmlFor={name} className="font-semibold">{label}{optional && <span className="font-normal"> ({optional})</span>}</label>
      {children({ id: name, name, className: FIELD, 'aria-describedby': said, 'aria-invalid': problem ? true : undefined })}
      {hint && <p id={`${name}-hint`} className="text-sm">{hint}</p>}
      {problem && <Problem id={`${name}-problem`}>{problem}</Problem>}
    </div>
  );
}

export const Problem = ({ id, children }: { id?: string; children: string }) => <p id={id} className="border-l-6 border-yellow bg-navy px-3 py-2 text-sm font-semibold text-white">{children}</p>;

type Value = { value: string; change: (name: string, value: string) => void };

export function Input({ value, change, ...field }: Shared & Value & Pick<React.ComponentProps<'input'>, 'type' | 'autoComplete' | 'inputMode' | 'maxLength' | 'max' | 'placeholder' | 'autoCapitalize'>) {
  const { name, label, hint, optional, problem, wide, ...input } = field;
  return (
    <Field {...{ name, label, hint, optional, problem, wide }}>
      {(props) => <input {...props} {...input} className={`${props.className} text-navy`} value={value} onChange={({ currentTarget }) => change(name, currentTarget.value)} aria-required={!optional || undefined} />}
    </Field>
  );
}

const LOOK: Look = {
  button: `${FIELD} flex cursor-pointer items-center justify-between gap-2 pr-3 text-left text-navy`,
  list: 'rounded-xl border-2 border-navy bg-white p-1.5 text-navy shadow-[0_12px_32px_rgb(7_19_47/.24)]',
  option: 'flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-lg px-3 py-1.5 text-lg/snug data-active:bg-navy data-active:text-white aria-selected:font-semibold',
};

export function Select({ value, change, options, placeholder, ...field }: Shared & Value & { options: readonly Option[]; placeholder?: string }) {
  return (
    <Field {...field}>
      {({ id, ...props }) => <Dropdown id={id} name={field.name} aria-describedby={props['aria-describedby']} aria-invalid={props['aria-invalid']} look={LOOK} value={value} change={(chosen) => change(field.name, chosen)} options={options} placeholder={placeholder} aria-required={!field.optional || undefined} />}
    </Field>
  );
}
