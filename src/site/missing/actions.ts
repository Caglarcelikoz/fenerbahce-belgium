'use server';

import type { Problems } from '@/shared/applications/read';
import { complete } from '@/shared/applications/review';
import { MAX_BYTES } from '@/shared/files/uploads';
import { text } from '@/shared/form-data';
import { payloadClient, siteOnly } from '@/site/member/session';

export type Completed = { done: true } | { problems: Problems } | { expired: true } | { taken: true };

const KINDS = ['portrait', 'copy'] as const;

/** Can be called by anyone who knows its address. The link is what gives access. */
export async function completeApplication(form: FormData): Promise<Completed> {
  await siteOnly();
  const files: Partial<Record<(typeof KINDS)[number], Buffer>> = {};
  for (const name of KINDS) {
    const file = form.get(name);
    if (!(file instanceof File) || !file.size) continue;
    if (file.size > MAX_BYTES) return { problems: { [name]: 'large' } };
    files[name] = Buffer.from(await file.arrayBuffer());
  }
  return (await complete(await payloadClient(), text(form, 'link').slice(0, 100), { typed: (name) => text(form, name), ...files })) ?? { expired: true };
}
