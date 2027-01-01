'use client';

import { toast, useField, useForm } from '@payloadcms/ui';
import { useEffect, useRef } from 'react';
import { smaller } from '@/shared/files/smaller';

const ENOUGH = 2400;
const LARGEST_BYTES = 1_500_000;

/** A phone photo is larger than the host accepts, so the browser makes it smaller before it is sent. Saving waits for it. */
export function SmallerPhoto() {
  const { value, setValue } = useField<File | null>({ path: 'file' });
  const { setProcessing } = useForm();
  const made = useRef<File>(null);
  useEffect(() => {
    if (!(value instanceof File) || value === made.current || value.size <= LARGEST_BYTES) return;
    let current = true;
    setProcessing(true);
    void smaller(value, ENOUGH).then((photo) => {
      if (!current) return;
      if (photo) {
        made.current = new File([photo], `${value.name.replace(/\.\w+$/, '')}.jpg`, { type: 'image/jpeg' });
        setValue(made.current);
      } else {
        setValue(null);
        toast.error('Bu fotoğraf açılamadı. JPEG, PNG veya WebP seç.');
      }
    }).finally(() => setProcessing(false));
    return () => { current = false; };
  }, [value, setValue, setProcessing]);
  return null;
}
