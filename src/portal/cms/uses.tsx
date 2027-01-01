import Link from 'next/link';
import type { UIFieldServerProps } from 'payload';
import { usesOfDocument, usesOfPhoto } from '@/shared/files/uses';

/** Where a photo or document stands on the site. Nothing for one that is still being added. */
export async function Uses({ id, collectionSlug, req }: UIFieldServerProps) {
  if (!id) return null;
  const uses = await (collectionSlug === 'documents' ? usesOfDocument : usesOfPhoto)(req, Number(id));
  return (
    <div className="uses">
      <h2>Nerede kullanılıyor?</h2>
      {uses.length ? <ul>{uses.map(({ kind, title, href }, i) => <li key={i}>{kind}: <Link href={href} prefetch={false}>{title}</Link></li>)}</ul> : <p>Henüz bir yerde kullanılmıyor.</p>}
    </div>
  );
}
