'use client';

import { FieldError, FieldLabel, useField, useFormFields } from '@payloadcms/ui';
import type { TextFieldClientProps } from 'payload';
import { contrast, ENOUGH, isColour, pairs } from '@/shared/site-settings/colours';

export function Colour({ field, path, readOnly }: TextFieldClientProps) {
  const { value, setValue, showError, disabled } = useField<string>({ path });
  const locked = readOnly || disabled;
  return (
    <div className={`field-type text${showError ? ' error' : ''}`} style={{ marginBottom: 20 }}>
      <FieldLabel label={field.label} path={path} required />
      <div className="field-type__wrap" style={{ display: 'flex', gap: 10 }}>
        <FieldError path={path} showError={showError} />
        <input type="color" aria-label={`${String(field.label)}, renk seç`} value={isColour(value) ? value : '#000000'} disabled={locked} onChange={(event) => setValue(event.target.value.toUpperCase())} style={{ width: 56, height: 40, padding: 2, flex: 'none' }} />
        <input id={`field-${path}`} type="text" value={value ?? ''} disabled={locked} maxLength={7} onChange={(event) => setValue(event.target.value)} />
      </div>
    </div>
  );
}

export function Contrast() {
  const [yellow, navy] = useFormFields(([fields]) => [fields?.yellow?.value, fields?.navy?.value]);
  if (!isColour(yellow) || !isColour(navy)) return null;
  return (
    <div role="status" style={{ display: 'grid', gap: 10 }}>
      {pairs({ yellow, navy }).map(({ label, back, text }) => {
        const enough = contrast(back, text) >= ENOUGH;
        return (
          <div key={label} style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center' }}>
            <b style={{ background: back, color: text, padding: '10px 14px', borderRadius: 6 }}>{label}</b>
            <span>{enough ? 'İyi okunuyor.' : 'Uyarı: bu iki renk birbirine çok yakın, yazı zor okunur.'}</span>
          </div>
        );
      })}
    </div>
  );
}
