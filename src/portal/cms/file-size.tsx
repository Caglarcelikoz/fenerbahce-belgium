'use client';

import { toast, useField } from '@payloadcms/ui';
import { useEffect } from 'react';

const LARGEST_BYTES = 4_000_000; // the host refuses more than 4.5 MB, with an answer nobody understands

/** Unlike a photo, a PDF cannot be made smaller here. */
export function FileSize() {
  const { value, setValue } = useField<File | null>({ path: 'file' });
  useEffect(() => {
    if (!(value instanceof File) || value.size <= LARGEST_BYTES) return;
    setValue(null);
    toast.error('Bu belge çok büyük. En fazla 4 MB olabilir. PDF’i daha küçük kaydet.');
  }, [value, setValue]);
  return null;
}
