import type { DefaultServerCellComponentProps } from 'payload';
import { payloadClient, requireBoardUser } from '@/portal/session';
import { photoLink } from '@/shared/files/site-photos';
import { LanguageBadges } from './language-badges';

/** The list itself is read in one language, so the state of the others comes from here. */
export async function LanguagesCell({ rowData, collectionSlug }: DefaultServerCellComponentProps) {
  if (!rowData?.id || (collectionSlug !== 'news' && collectionSlug !== 'pages' && collectionSlug !== 'events')) return null;
  const [payload, user] = await Promise.all([payloadClient(), requireBoardUser()]);
  const doc = await payload.findByID({ collection: collectionSlug, id: rowData.id, locale: 'all', depth: 0, select: { title: true, state: true }, user, overrideAccess: false, disableErrors: true });
  return doc && <LanguageBadges doc={doc as never} short />;
}

export async function PhotoCell({ cellData, collectionSlug }: DefaultServerCellComponentProps) {
  const id = typeof cellData === 'object' && cellData ? (cellData as { id: number }).id : cellData;
  if (!id) return <span className="cms-photo" />;
  const [payload, user] = await Promise.all([payloadClient(), requireBoardUser()]);
  const photo = await payload.findByID({ collection: 'photos', id: Number(id), depth: 0, select: { key: true }, user, overrideAccess: false, disableErrors: true });
  // eslint-disable-next-line @next/next/no-img-element -- already made small when it was uploaded
  return photo?.key ? <img className={collectionSlug === 'sponsors' ? 'cms-photo cms-logo' : 'cms-photo'} src={photoLink(photo.key, 480)} alt="" loading="lazy" /> : <span className="cms-photo" />;
}
