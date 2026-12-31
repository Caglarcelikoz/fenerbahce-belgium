'use client';

import { useRowLabel } from '@payloadcms/ui';

export function MenuRow({ name = 'Bağlantı' }: { name?: string }) {
  const { data, rowNumber } = useRowLabel<{ label?: string; visible?: boolean }>();
  return <span>{data?.label || `${name} ${(rowNumber ?? 0) + 1}`}{data?.visible === false && ' (gizli)'}</span>;
}
