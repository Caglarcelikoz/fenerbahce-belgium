'use client';

import { useState } from 'react';
import { PHOTOS, smaller } from '@/shared/files/smaller';
import type { Problem as Mistake } from '@/shared/applications/read';
import type { FormTexts } from '@/shared/applications/texts';
import { Problem } from '@/shared/problem';

/** The host refuses more than 4.5 MB for everything together, and a photo stays far below that once it is smaller. */
const LARGEST_PDF = 3 * 1024 * 1024;

export type Chosen = { content: Blob; name: string; preview?: string };

type Props = {
  name: 'portrait' | 'copy'; label: string; hint: string; notice?: string; problem?: string; pdf?: boolean; texts: FormTexts;
  chosen?: Chosen; choose: (chosen: Chosen | undefined, mistake?: Mistake) => void;
};

const asAddress = (content: Blob) => new Promise<string>((ready) => {
  const reader = new FileReader();
  reader.onload = () => ready(String(reader.result));
  reader.readAsDataURL(content);
});

/** Stays on the page only: nothing of it is kept in the browser. */
export function FileField({ name, label, hint, notice, problem, pdf, texts, chosen, choose }: Props) {
  const [busy, setBusy] = useState(false);

  async function take({ currentTarget: field }: React.ChangeEvent<HTMLInputElement>) {
    const file = field.files?.[0];
    if (!file) return;
    field.value = ''; // so the same file can be chosen again
    if (pdf && file.type === 'application/pdf') return file.size > LARGEST_PDF ? choose(undefined, 'large') : choose({ content: file, name: file.name });
    setBusy(true);
    const photo = await smaller(file, pdf ? 2000 : 1200);
    if (photo) choose({ content: photo, name: file.name, preview: await asAddress(photo) });
    else choose(undefined, pdf ? 'copy' : 'photo');
    setBusy(false);
  }

  return (
    <div className="grid content-start gap-2">
      <p id={`${name}-label`} className="font-semibold">{label}</p>
      <p id={`${name}-hint`} className="-mt-1.5 text-sm">{hint}</p>
      {notice && <p id={`${name}-notice`} className="rounded-lg border-2 border-yellow px-3.5 py-2.5 text-sm font-semibold">{notice}</p>}
      <div className="flex items-center gap-4">
        {/* eslint-disable-next-line @next/next/no-img-element -- only on this device */}
        {chosen?.preview && <img src={chosen.preview} alt="" className="size-20 flex-none rounded-lg border-2 border-navy object-cover" />}
        <div className="grid min-w-0 justify-items-start gap-1">
          <label className="inline-flex min-h-12 cursor-pointer items-center rounded-lg border-2 border-navy px-4 font-semibold hover:bg-navy hover:text-white has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-navy has-aria-invalid:border-red has-aria-invalid:bg-red-pale has-aria-invalid:text-red">
            {busy ? texts.joPreparing : chosen ? texts.joPickOther : texts.joPick}
            <input id={name} type="file" className="sr-only" accept={pdf ? `${PHOTOS},application/pdf` : PHOTOS} onChange={take} disabled={busy} aria-labelledby={`${name}-label`} aria-describedby={[`${name}-hint`, notice && `${name}-notice`, problem && `${name}-problem`].filter(Boolean).join(' ')} aria-invalid={problem ? true : undefined} />
          </label>
          <span role="status" className="w-full truncate text-sm">{chosen?.name}</span>
        </div>
      </div>
      {problem && <Problem id={`${name}-problem`}>{problem}</Problem>}
    </div>
  );
}
