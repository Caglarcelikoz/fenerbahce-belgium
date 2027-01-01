import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from 'node:crypto';

/** Without the key nothing about identity can be saved online: that is the switch until real applications open. */
export const identityIsOpen = () => !process.env.VERCEL || (process.env.IDENTITY_KEY ?? '').trim().length >= 32;

function key() {
  if (!identityIsOpen()) throw new Error('IDENTITY_KEY is missing or shorter than 32 characters.');
  // Everyone can read the second one here: with real people on this computer, IDENTITY_KEY belongs in .env.local as well.
  const secret = process.env.IDENTITY_KEY?.trim() || 'only-invented-people-on-this-computer';
  return Buffer.from(hkdfSync('sha256', secret, '', 'identity-numbers', 32));
}

/** `owner` says whose number it is. A sealed number copied to someone else does not open. */
export function seal(value: string, owner: string) {
  const start = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key(), start).setAAD(Buffer.from(owner));
  const content = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
  return ['1', start, cipher.getAuthTag(), content].map((part) => (typeof part === 'string' ? part : part.toString('base64url'))).join('.');
}

export function unseal(sealed: string, owner: string) {
  const [version, start, tag, content] = sealed.split('.');
  if (version !== '1') throw new Error('Unknown seal.');
  const decipher = createDecipheriv('aes-256-gcm', key(), Buffer.from(start, 'base64url'), { authTagLength: 16 }).setAAD(Buffer.from(owner)).setAuthTag(Buffer.from(tag, 'base64url'));
  return Buffer.concat([decipher.update(Buffer.from(content, 'base64url')), decipher.final()]).toString('utf8');
}
