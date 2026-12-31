'use client';

import { startTransition, useActionState, useState } from 'react';
import type { FormState } from '@/portal/sign-in/actions';

const PHOTOS = 'image/jpeg,image/png,image/webp'; // an iPhone turns its own format into JPEG for this list
const LARGEST = 4 * 1024 * 1024;

/** A phone photo is far larger than needed and than the host accepts, so it is made smaller here first. */
async function smaller(photo: File, size: number) {
  const picture = await createImageBitmap(photo);
  const scale = Math.min(1, size / Math.max(picture.width, picture.height));
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [Math.round(picture.width * scale), Math.round(picture.height * scale)];
  const paper = canvas.getContext('2d')!;
  paper.fillStyle = '#fff';
  paper.fillRect(0, 0, canvas.width, canvas.height);
  paper.drawImage(picture, 0, 0, canvas.width, canvas.height);
  return new Promise<Blob | null>((ready) => canvas.toBlob(ready, 'image/jpeg', 0.88));
}

type Props = { action: (state: FormState, form: FormData) => Promise<FormState>; id: number; label: string; pdf?: boolean };

/** Choosing the file is enough; there is no second button. */
export function FileForm({ action, id, label, pdf }: Props) {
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
    const ready = isPdf ? file : await smaller(file, 2400).catch(() => null);
    field.value = '';
    setPreparing(false);
    if (!ready) return setProblem('Bu fotoğraf açılamadı. JPG veya PNG seç.');
    if (ready.size > LARGEST) return setProblem('Dosya çok büyük. En çok 4 MB.');
    const form = new FormData();
    form.set('id', String(id));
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
