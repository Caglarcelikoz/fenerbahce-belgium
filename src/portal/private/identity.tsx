import { Badge } from '@/portal/badge';
import { Input } from '@/portal/field';
import { Form } from '@/portal/form';
import { Select } from '@/portal/select';
import { mayI, payloadClient } from '@/portal/session';
import { fileOf } from '@/shared/files/private-files';
import { ASKED_NUMBERS, NUMBER_KINDS, type NumberKind } from '@/shared/identity/numbers';
import { identityIsOpen } from '@/shared/identity/seal';
import { belongsTo, type Owner } from '@/shared/owner';
import { dateText } from '@/shared/members/labels';
import { checkedStep, saveCopyStep, saveNumberStep, showNumberStep } from './actions';
import { FileForm } from './file-form';
import { OwnerFields, pageOf } from './owner';

/** Whoever may view sees that something exists. Only an administrator opens it, and the log says so. */
export async function Identity({ owner, closed }: { owner: Owner; /** Nothing can be added any more. */ closed?: boolean }) {
  const kinds = Object.entries('member' in owner ? NUMBER_KINDS : ASKED_NUMBERS) as [NumberKind, string][];
  const [payload, mayOpen] = [await payloadClient(), await mayI('identity', 'edit')];
  const mayAdd = mayOpen && !closed && identityIsOpen();
  const [{ docs: records }, copy, { copyDays }] = await Promise.all([
    payload.find({ collection: 'identity-records', where: belongsTo(owner), pagination: false, depth: 0, select: { kind: true } }),
    fileOf(payload, owner, 'identity'),
    payload.findGlobal({ slug: 'identity-rules', depth: 0 }),
  ]);
  const saved = (kind: NumberKind) => records.some((record) => record.kind === kind);
  const lastDay = copy && dateText(new Date(Date.parse(copy.createdAt) + copyDays * 86_400_000).toISOString());
  const id = <OwnerFields owner={owner} />;
  const row = 'grid gap-3 border-t border-line py-3.5 first:border-0 first:pt-0';

  return (
    <section className="card">
      <div>
        <h2>Kimlik</h2>
        <p className="text-sm text-muted">{mayOpen ? 'Hassas bilgiler. Her açılış, kim ve ne zaman, kayıtlara yazılır.' : 'Hassas bilgiler. Yalnızca yöneticiler açabilir.'}</p>
      </div>
      {!identityIsOpen() && <p className="rounded-lg bg-[#FFF3BF] px-3.25 py-2.75 text-sm text-[#5C4700]">Kimlik bilgileri burada henüz kapalı. Gerçek başvurular başlayınca açılır.</p>}
      <div>
        {kinds.map(([kind, name]) => (
          <div key={kind} className={row}>
            <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="text-sm font-semibold">{name}</h3><Badge tone={saved(kind) ? 'good' : 'plain'}>{saved(kind) ? 'Kayıtlı' : 'Yok'}</Badge></div>
            {mayOpen && saved(kind) && <Form action={showNumberStep} button="Göster" quiet>{id}<input type="hidden" name="kind" value={kind} /></Form>}
          </div>
        ))}
        <div className={row}>
          <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="text-sm font-semibold">Kimlik fotokopisi</h3><Badge tone={copy ? 'wait' : 'plain'}>{copy ? 'Kontrol bekliyor' : 'Yok'}</Badge></div>
          <p className="text-sm text-muted">{copy ? `Kontrol edilince silinir. Kontrol edilmezse ${lastDay} tarihinde kendiliğinden silinir.` : 'Yalnızca kontrol içindir, sonra saklanmaz.'}</p>
          {mayOpen && !closed && copy && (
            <div className="flex flex-wrap items-start gap-2">
              <a className="button bg-white text-navy inset-ring-[1.5px] inset-ring-edge" href={`${pageOf(owner)}/kimlik`} target="_blank" rel="noreferrer">Fotokopiyi aç</a>
              <Form action={checkedStep} button="Kontrol ettim, sil">{id}</Form>
            </div>
          )}
          {mayAdd && !copy && <FileForm action={saveCopyStep} owner={owner} label="Fotoğraf veya PDF ekle" pdf />}
        </div>
      </div>
      {mayAdd && (
        <details>
          <summary>Numara ekle veya düzelt</summary>
          <div className="pt-2">
            <Form action={saveNumberStep} button="Kaydet">
              {id}
              <div className="fields">
                <Select name="kind" label="Tür" options={kinds} defaultValue={kinds[0][0]} />
                <Input label="Numara" name="number" autoComplete="off" maxLength={20} required />
              </div>
            </Form>
          </div>
        </details>
      )}
    </section>
  );
}
