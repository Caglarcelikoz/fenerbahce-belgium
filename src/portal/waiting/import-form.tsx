'use client';

import { startTransition, useActionState, useRef, useState } from 'react';
import { importStep, type ImportState } from './actions';

const LARGEST = 4 * 1024 * 1024;

/** Choosing the file only shows what is in it. The same file goes to the server again when the board agrees. */
export function ImportForm() {
  const [file, setFile] = useState<File | null>(null);
  const [problem, setProblem] = useState('');
  const field = useRef<HTMLInputElement>(null);
  const [state, send, busy] = useActionState(async (before: ImportState, form: FormData) => {
    const answer = await importStep(before, form);
    if (answer.done) setFile(null);
    return answer;
  }, {});

  const go = (chosen: File, save: boolean) => {
    const form = new FormData();
    form.set('file', chosen);
    if (save) form.set('save', 'yes');
    startTransition(() => send(form));
  };
  const choose = () => {
    const chosen = field.current?.files?.[0];
    if (!chosen) return;
    field.current!.value = ''; // so the same file can be chosen again
    setProblem(chosen.size > LARGEST ? 'Dosya çok büyük. En çok 4 MB.' : '');
    if (chosen.size > LARGEST) return;
    setFile(chosen);
    go(chosen, false);
  };

  const { found } = state;
  const error = problem || (!busy && state.error);
  return (
    <div className="grid justify-items-start gap-3.5">
      <label className="button inline-flex w-auto bg-white text-navy inset-ring-[1.5px] inset-ring-edge has-disabled:opacity-60 has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-[#2F6BFF]">
        {busy ? 'Bekle…' : 'Excel dosyası seç'}
        <input ref={field} type="file" className="sr-only min-h-0" accept=".xlsx" onChange={choose} disabled={busy} />
      </label>
      <div role="status" aria-live="polite" className="w-full empty:hidden">
        {error && <p className="rounded-lg bg-red-pale px-3.25 py-2.75 text-sm text-red">{error}</p>}
        {!error && state.done && <p className="rounded-lg bg-green-pale px-3.25 py-2.75 text-sm text-green">{state.done}</p>}
        {!error && !busy && found && file && (
          <div className="grid justify-items-start gap-3 rounded-xl bg-back p-4 text-sm">
            <p><b>{file.name}</b> okundu. Henüz hiçbir şey kaydedilmedi.</p>
            <ul className="grid gap-1">
              <li><b>{found.people}</b> numaralı üye bulundu</li>
              <li><b>{found.fresh}</b> yeni kişi listeye alınacak, <b>{found.doubtful}</b> kişide bakılacak bir nokta var</li>
              {found.known > 0 && <li><b>{found.known}</b> kişi zaten listede; onlar değişmez</li>}
              {found.taken.length > 0 && <li><b>{found.taken.length}</b> kişi alınmayacak, çünkü numarası başka bir üyede: {found.taken.join(', ')}</li>}
            </ul>
            {found.fresh > 0 && <button type="button" onClick={() => go(file, true)}>{found.fresh} kişiyi listeye al</button>}
          </div>
        )}
      </div>
    </div>
  );
}
