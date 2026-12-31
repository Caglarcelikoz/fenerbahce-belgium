import { Form } from '@/portal/form';
import { payloadClient } from '@/portal/session';
import { fileOf } from '@/shared/files/private-files';
import { removePhotoStep, savePhotoStep } from './actions';
import { FileForm } from './file-form';

type Props = { member: { id: number; firstName: string; lastName: string }; mayEdit: boolean };

export async function Photo({ member, mayEdit }: Props) {
  const photo = await fileOf(await payloadClient(), member.id, 'portrait');
  const size = 'size-24 shrink-0 rounded-[14px]';
  return (
    <div className="flex flex-wrap items-center gap-4">
      {photo
        // eslint-disable-next-line @next/next/no-img-element -- private: it may never pass through the image cache
        ? <img className={`${size} bg-line object-cover`} src={`/uyeler/${member.id}/foto?v=${photo.id}`} alt={`${member.firstName} ${member.lastName}`} width={96} height={96} />
        : <span className={`${size} grid place-items-center bg-navy text-xl font-bold text-yellow`} aria-hidden>{(member.firstName[0] ?? '') + (member.lastName[0] ?? '')}</span>}
      {mayEdit && (
        <div className="flex flex-wrap items-start gap-2">
          <FileForm action={savePhotoStep} id={member.id} label={photo ? 'Fotoğrafı değiştir' : 'Fotoğraf ekle'} />
          {photo && <Form action={removePhotoStep} button="Sil" quiet><input type="hidden" name="id" value={member.id} /></Form>}
        </div>
      )}
    </div>
  );
}
