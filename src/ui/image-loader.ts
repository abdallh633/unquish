import { fitSize, MAX_FILE_BYTES, MAX_SOURCE_PIXELS } from '../core/decode/options.ts';
import type { DecodeError } from '../core/decode/types.ts';

// No SVG: it is a document that can contain scripts and links, not a photo.
const RASTER_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'image/gif',
  'image/bmp',
  'image/x-ms-bmp',
  'image/avif',
  'image/heic',
  'image/heif',
  // Windows does not know the type of some photos (HEIC). The browser then tries to read it.
  '',
]);

export type LoadedImage = { ok: true; image: ImageData } | { ok: false; error: DecodeError };

/** Turns a photo into pixels. Keeps no copy of it. */
export async function loadImage(file: Blob): Promise<LoadedImage> {
  if (!RASTER_TYPES.has(file.type.toLowerCase())) return { ok: false, error: 'not-image' };
  if (file.size > MAX_FILE_BYTES) return { ok: false, error: 'too-large' };

  const size = await readSize(file);
  if (!size) return { ok: false, error: 'not-image' };
  if (size.width * size.height > MAX_SOURCE_PIXELS) return { ok: false, error: 'too-large' };

  const { width, height } = fitSize(size.width, size.height);
  let bitmap: ImageBitmap;
  try {
    const scaled = width !== size.width || height !== size.height;
    bitmap = await createImageBitmap(
      file,
      scaled ? { resizeWidth: width, resizeHeight: height, resizeQuality: 'high' } : {},
    );
  } catch {
    return { ok: false, error: 'not-image' };
  }

  const canvas = document.createElement('canvas');
  try {
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (!context) return { ok: false, error: 'decoder-failed' };
    // Transparent images would turn black, and black on black has no QR code.
    context.fillStyle = 'white';
    context.fillRect(0, 0, width, height);
    context.drawImage(bitmap, 0, 0);
    return { ok: true, image: context.getImageData(0, 0, width, height) };
  } catch {
    // Not enough memory for the pixels.
    return { ok: false, error: 'too-large' };
  } finally {
    bitmap.close();
    // Frees the pixels now. Safari keeps them for a long time otherwise.
    canvas.width = 0;
    canvas.height = 0;
  }
}

/** Reads the size without unpacking the photo, so a giant one can be refused first. */
async function readSize(file: Blob): Promise<{ width: number; height: number } | null> {
  const url = URL.createObjectURL(file);
  try {
    return await new Promise((resolve) => {
      const image = new Image();
      image.onload = () => {
        const { naturalWidth: width, naturalHeight: height } = image;
        resolve(width > 0 && height > 0 ? { width, height } : null);
      };
      image.onerror = () => {
        resolve(null);
      };
      image.src = url;
    });
  } finally {
    URL.revokeObjectURL(url);
  }
}
