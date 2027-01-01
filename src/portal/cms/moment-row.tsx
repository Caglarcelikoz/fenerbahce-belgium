'use client';

import { useRowLabel } from '@payloadcms/ui';

export function MomentRow() {
  const { data, rowNumber } = useRowLabel<{ year?: string; title?: string; visible?: boolean }>();
  return <span>{[data?.year, data?.title].filter(Boolean).join(' · ') || `An ${(rowNumber ?? 0) + 1}`}{data?.visible === false && ' (gizli)'}</span>;
}
