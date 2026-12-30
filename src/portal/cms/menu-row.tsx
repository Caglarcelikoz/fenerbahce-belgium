'use client';

import { useRowLabel } from '@payloadcms/ui';

export function MenuRow() {
  const { data, rowNumber } = useRowLabel<{ label?: string; visible?: boolean }>();
  return <span>{data?.label || `Bağlantı ${(rowNumber ?? 0) + 1}`}{data?.visible === false && ' (gizli)'}</span>;
}
