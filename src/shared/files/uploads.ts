import sharp from 'sharp';

/** Largest file that reaches the server. The host refuses more than 4.5 MB, so the browser makes photos smaller first. */
export const MAX_BYTES = 4 * 1024 * 1024;

const PIXELS = { portrait: 800, identity: 2000 };
export type FileKind = keyof typeof PIXELS;

const starts = (content: Buffer, text: string, from = 0) => content.toString('latin1', from, from + text.length) === text;
const isPhoto = (content: Buffer) => starts(content, '\xFF\xD8\xFF') || starts(content, '\x89PNG\r\n\x1A\n') || (starts(content, 'RIFF') && starts(content, 'WEBP', 8));
const isPdf = (content: Buffer) => starts(content, '%PDF-') && content.subarray(-1024).includes('%%EOF');

/**
 * Looks at the content itself, never at the name or what the browser says. A photo is written again,
 * which leaves out where and when it was taken. Gives null for anything we do not accept.
 */
export async function acceptFile(kind: FileKind, content: Buffer) {
  if (!content.length || content.length > MAX_BYTES) return null;
  if (kind === 'identity' && isPdf(content)) return { content: new Uint8Array(content), type: 'application/pdf', extension: 'pdf' };
  if (!isPhoto(content)) return null;
  const size = PIXELS[kind];
  try {
    const photo = await sharp(content, { limitInputPixels: 50_000_000 }).autoOrient().resize({ width: size, height: size, fit: 'inside', withoutEnlargement: true }).webp({ quality: 82 }).toBuffer();
    return { content: new Uint8Array(photo), type: 'image/webp', extension: 'webp' };
  } catch {
    return null; // damaged, or not a photo after all
  }
}
