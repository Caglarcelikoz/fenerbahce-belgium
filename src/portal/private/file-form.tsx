'use client';

import { startTransition, useActionState, useState } from 'react';
import { PHOTOS, smaller } from '@/shared/files/smaller';
import { type Owner, recordOf } from '@/shared/owner';
import type { FormState } from '@/portal/sign-in/actions';

const LARGEST = 4 * 1024 * 1024;

type Props = { action: (state: FormState, form: FormData) => Promise<FormState>; owner: Owner; label: string; pdf?: boolean };

/** Choosing the file is enough; there is no second button. */
export function FileForm({ action, owner, label, pdf }: Props) {
  const [state, send, sending] = useActionState(action, {});
  const [problem, setProblem] = useState('');
  const [preparing, setPreparing] = useState(false);
  const busy = sending || preparing;

  async function choose({ currentTarget: field }: React.ChangeEvent<HTMLInputElement>) {
    const file = field.files?.[0];
    if (!file) return;
    setProblem('');
    setPreparing(true);
    const isPdf = pdf && file.type === 'application/pdf';
    const ready = isPdf ? file : await smaller(file, 2400);
    field.value = '';
    setPreparing(false);
    if (!ready) return setProblem('Bu fotoğraf açılamadı. JPG veya PNG seç.');
    if (ready.size > LARGEST) return setProblem('Dosya çok büyük. En çok 4 MB.');
    const form = new FormData();
    const { collection, record } = recordOf(owner);
    form.set('about', collection);
    form.set('id', record);
    form.set('file', ready, 'dosya');
    startTransition(() => send(form));
  }

  const error = problem || (!busy && state.error);
  return (
    <div className="grid justify-items-start gap-2">
      <label className="button inline-flex w-auto bg-white text-navy inset-ring-[1.5px] inset-ring-edge has-disabled:opacity-60 has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-[#2F6BFF]">
        {busy ? 'Yükleniyor…' : label}
        <input type="file" className="sr-only min-h-0" accept={pdf ? `${PHOTOS},application/pdf` : PHOTOS} onChange={choose} disabled={busy} />
      </label>
      <div role="status" aria-live="polite">{error && <p className="rounded-lg bg-red-pale px-3.25 py-2.75 text-sm text-red">{error}</p>}</div>
    </div>
  );
}
