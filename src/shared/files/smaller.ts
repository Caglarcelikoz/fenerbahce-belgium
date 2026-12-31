// For the browser. A phone photo is far larger than needed and than the host accepts, so it is made smaller before it is sent.

export const PHOTOS = 'image/jpeg,image/png,image/webp'; // an iPhone turns its own format into JPEG for this list

/** Null for something that is not a photo. */
export async function smaller(photo: File, size: number) {
  try {
    const picture = await createImageBitmap(photo);
    const scale = Math.min(1, size / Math.max(picture.width, picture.height));
    const canvas = document.createElement('canvas');
    [canvas.width, canvas.height] = [Math.round(picture.width * scale), Math.round(picture.height * scale)];
    const paper = canvas.getContext('2d')!;
    paper.fillStyle = '#fff';
    paper.fillRect(0, 0, canvas.width, canvas.height);
    paper.drawImage(picture, 0, 0, canvas.width, canvas.height);
    return await new Promise<Blob | null>((ready) => canvas.toBlob(ready, 'image/jpeg', 0.88));
  } catch {
    return null;
  }
}
