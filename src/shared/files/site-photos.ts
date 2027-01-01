import { randomUUID } from 'node:crypto';
import sharp from 'sharp';
import { putFile, removeFile, storageOf } from './storage';

// Photos of the site. Each is saved in a few widths in the public bucket, so a phone never loads more than it shows.
// A photo that is replaced gets a new name, so browsers may keep the old one for a year.

const WIDTHS = [480, 960, 1600];
export const LARGEST_PHOTO = WIDTHS.at(-1)!;

const nameOf = (key: string, width: number) => `photos/${key}-${width}.webp`;

/** The address visitors load files from: the public bucket, or the stand-in on this computer. */
export const publicAddress = () => (process.env.VERCEL ? process.env.R2_PUBLIC_URL?.trim().replace(/\/$/, '') : storageOf('public').address);
export const photoLink = (key: string, width: number) => `${publicAddress()}/${nameOf(key, width)}`;

/** Never offers a width the photo does not really have. */
export const photoSources = (key: string, width: number) =>
  [...WIDTHS.filter((size) => size < width), Math.min(width, LARGEST_PHOTO)].map((size) => `${photoLink(key, WIDTHS.find((saved) => saved >= size)!)} ${size}w`).join(', ');

/** A drawing has no size of its own: without this a small logo would come out blurred. */
async function densityOf(content: Buffer) {
  const { format, width } = await sharp(content).metadata();
  return format === 'svg' && width ? Math.min(Math.max(Math.round((72 * 960) / width), 72), 2400) : undefined;
}

/**
 * Written again, which leaves out where and when it was taken. Null for something that is not a photo.
 * An SVG, as many logos are, becomes a picture too: the file itself, which can hold a script, is never kept or shown.
 */
export async function savePhoto(content: Buffer) {
  const key = randomUUID();
  try {
    const density = await densityOf(content);
    const sizes = await Promise.all(WIDTHS.map((width) => sharp(content, { limitInputPixels: 60_000_000, density }).autoOrient().resize({ width, withoutEnlargement: true }).webp({ quality: 78 }).toBuffer({ resolveWithObject: true })));
    await Promise.all(sizes.map(({ data }, i) => putFile('public', nameOf(key, WIDTHS[i]), new Uint8Array(data), 'image/webp')));
    const { width, height } = sizes.at(-1)!.info;
    return { key, width, height };
  } catch (error) {
    if (error instanceof Error && error.message.startsWith('Storage refused')) throw error;
    return null;
  }
}

export const removePhoto = (key: string) => Promise.all(WIDTHS.map((width) => removeFile('public', nameOf(key, width))));
