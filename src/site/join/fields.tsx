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
      {(props) => <input {...props} {...input} value={value} onChange={({ currentTarget }) => change(name, currentTarget.value)} aria-required={!optional || undefined} />}
    </Field>
  );
}

export function Select({ value, change, children, ...field }: Shared & Value & { children: React.ReactNode }) {
  return (
    <Field {...field}>
      {(props) => (
        <span className="relative grid text-navy">
          <select {...props} className={`${props.className} appearance-none pr-11 text-ellipsis`} value={value} onChange={({ currentTarget }) => change(field.name, currentTarget.value)} aria-required={!field.optional || undefined}>{children}</select>
          <svg viewBox="0 0 20 20" className="pointer-events-none absolute top-1/2 right-3.5 size-5 -translate-y-1/2" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 7.5 5 5 5-5" /></svg>
        </span>
      )}
    </Field>
  );
}
