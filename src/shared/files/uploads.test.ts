import sharp from 'sharp';
import { expect, it } from 'vitest';
import { acceptFile, MAX_BYTES } from './uploads';

const picture = () => sharp({ create: { width: 1200, height: 900, channels: 3, background: '#FFD400' } });

it('makes a photo smaller, upright and without the place where it was taken', async () => {
  const taken = await picture().withExif({ IFD0: { Make: 'Telefon' }, IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '50/1 51/1 0/1' } }).withMetadata({ orientation: 6 }).jpeg().toBuffer();
  expect((await sharp(taken).metadata()).exif).toBeDefined();
  const file = await acceptFile('portrait', taken);
  expect(file).toMatchObject({ type: 'image/webp', extension: 'webp' });
  const kept = await sharp(file!.content).metadata();
  expect([kept.width, kept.height, kept.exif, kept.xmp, kept.iptc, kept.orientation]).toEqual([600, 800, undefined, undefined, undefined, undefined]);
});

it('takes a PDF only as identity document', async () => {
  const pdf = Buffer.from('%PDF-1.7\n1 0 obj\nendobj\n%%EOF\n');
  expect(await acceptFile('identity', pdf)).toMatchObject({ type: 'application/pdf' });
  expect(await acceptFile('portrait', pdf)).toBeNull();
});

it.each([
  ['a web page', Buffer.from('<script>alert(1)</script>')],
  ['a drawing with a script', Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script/></svg>')],
  ['a half PDF', Buffer.from('%PDF-1.7')],
  ['a damaged photo', Buffer.from([0xff, 0xd8, 0xff, 1, 2, 3])],
  ['nothing', Buffer.alloc(0)],
  ['too much', Buffer.concat([Buffer.from('%PDF-'), Buffer.alloc(MAX_BYTES), Buffer.from('%%EOF')])],
])('refuses %s', async (_, content) => expect(await acceptFile('identity', content)).toBeNull());
