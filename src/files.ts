const MAX_BYTES = 25 * 1024 * 1024;
const MAX_PIXELS = 40_000_000;

export async function loadImage(file: File): Promise<ImageBitmap> {
  if (file.size > MAX_BYTES) throw new Error('File is larger than 25 MB.');
  const b = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const text = (from: number, to: number) => String.fromCharCode(...b.slice(from, to));
  const png = b[0] === 0x89 && text(1, 4) === 'PNG';
  const jpeg = b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
  const webp = text(0, 4) === 'RIFF' && text(8, 12) === 'WEBP';
  if (!png && !jpeg && !webp) throw new Error('Only real PNG, JPEG or WebP files are accepted.');

  const bitmap = await createImageBitmap(file);
  if (bitmap.width * bitmap.height > MAX_PIXELS) {
    bitmap.close();
    throw new Error('Image is over 40 megapixels.');
  }
  return bitmap;
}

export async function sha256(blob: Blob) {
  const digest = await crypto.subtle.digest('SHA-256', await blob.arrayBuffer());
  return Array.from(new Uint8Array(digest), (x) => x.toString(16).padStart(2, '0')).join('');
}
