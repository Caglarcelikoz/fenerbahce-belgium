import type { Photo } from './read';

/** The browser picks the width that fits. Photos come straight from storage, so our server never has to resize one. */
export const SitePhoto = ({ photo, sizes, className = '', first }: { photo: Photo; sizes: string; className?: string; first?: boolean }) => (
  // eslint-disable-next-line @next/next/no-img-element -- already saved in the right widths
  <img src={photo.src} srcSet={photo.sources} sizes={sizes} width={photo.width} height={photo.height} alt={photo.alt} className={className} style={{ objectPosition: photo.focus }} loading={first ? 'eager' : 'lazy'} fetchPriority={first ? 'high' : undefined} decoding="async" />
);
