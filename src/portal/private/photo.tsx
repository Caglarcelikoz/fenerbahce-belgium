import { Form } from '@/portal/form';
import { payloadClient } from '@/portal/session';
import type { Owner } from '@/shared/owner';
import { fileOf } from '@/shared/files/private-files';
import { removePhotoStep, savePhotoStep } from './actions';
import { FileForm } from './file-form';
import { OwnerFields, pageOf } from './owner';

type Props = { owner: Owner; person: { firstName: string; lastName: string }; mayEdit: boolean };

export async function Photo({ owner, person, mayEdit }: Props) {
  const photo = await fileOf(await payloadClient(), owner, 'portrait');
  const size = 'size-24 shrink-0 rounded-[14px]';
  return (
    <div className="flex flex-wrap items-center gap-4">
      {photo
        // eslint-disable-next-line @next/next/no-img-element -- private: it may never pass through the image cache
        ? <img className={`${size} bg-line object-cover`} src={`${pageOf(owner)}/foto?v=${photo.id}`} alt={`${person.firstName} ${person.lastName}`} width={96} height={96} />
        : <span className={`${size} grid place-items-center bg-navy text-xl font-bold text-yellow`} aria-hidden>{(person.firstName[0] ?? '') + (person.lastName[0] ?? '')}</span>}
      {mayEdit && (
        <div className="flex flex-wrap items-start gap-2">
          <FileForm action={savePhotoStep} owner={owner} label={photo ? 'Fotoğrafı değiştir' : 'Fotoğraf ekle'} />
          {photo && <Form action={removePhotoStep} button="Sil" quiet><OwnerFields owner={owner} /></Form>}
        </div>
      )}
    </div>
  );
}
