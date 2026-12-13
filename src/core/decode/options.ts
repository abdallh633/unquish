import type { ReaderOptions } from 'zxing-wasm/reader';

/** Decoder options for the worker and the Node tests. */
export const READER_OPTIONS = {
  // The whole QR family, also Micro QR.
  formats: ['QRCode'],
  // The default mode rewrites the text for display. We need the exact content.
  textMode: 'Plain',
  tryHarder: true,
  tryRotate: true,
  tryInvert: true,
  tryDownscale: true,
  maxNumberOfSymbols: 8,
} as const satisfies Omit<ReaderOptions, 'formats'> & { formats: readonly ['QRCode'] };

export const MAX_FILE_BYTES = 25 * 1024 * 1024;

/** Larger photos are refused: unpacking them could use up the memory of a phone. */
export const MAX_SOURCE_PIXELS = 120_000_000;

/**
 * Larger photos are scaled down to this. Some iPhones give an empty canvas above 4096 x 4096,
 * which would look like "no QR code found".
 */
export const MAX_DECODE_PIXELS = 4096 * 4096;

/** The size to decode at: never larger than the photo, with the same proportions. */
export function fitSize(width: number, height: number, maxPixels = MAX_DECODE_PIXELS) {
  const scale = Math.min(1, Math.sqrt(maxPixels / (width * height)));
  return {
    width: Math.max(1, Math.floor(width * scale)),
    height: Math.max(1, Math.floor(height * scale)),
  };
}
