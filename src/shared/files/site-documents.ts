import { randomUUID } from 'node:crypto';
import { inAddress } from '@/shared/news/news';
import { publicAddress } from './site-photos';
import { putFile, removeFile } from './storage';

/** A new file gets a new name, so browsers may keep the old one for a year. The words are for whoever saves it. */
const nameOf = (key: string) => `documents/${key}.pdf`;
export const documentLink = (key: string) => `${publicAddress()}/${nameOf(key)}`;

/** Null for something that is not a PDF, whatever its name says. */
export async function saveDocument(content: Buffer, filename: string) {
  if (content.subarray(0, 5).toString('latin1') !== '%PDF-') return null;
  const key = [inAddress(filename.replace(/\.pdf$/i, '')).slice(0, 50), randomUUID()].filter(Boolean).join('-');
  await putFile('public', nameOf(key), new Uint8Array(content), 'application/pdf');
  return key;
}

export const removeDocument = (key: string) => removeFile('public', nameOf(key));
