import { readBarcodes, type ReadResult } from 'zxing-wasm/reader';
import { MAX_DECODE_PIXELS, READER_OPTIONS } from './options.ts';
import type { DecodedCode, DecodeResult, PixelImage } from './types.ts';

/**
 * Finds every QR code in an image. Never throws. Changes the pixels of `image`.
 * The caller prepares the decoder first (where to load the wasm file from).
 *
 * It scans twice. A sticker on top of another QR code can confuse the decoder, so that it only
 * finds the sticker. The second scan runs with the found codes painted over, which shows the
 * code below. It also removes small specks (`tryDenoise`), which helps with damaged codes.
 */
export async function decodeImage(image: PixelImage, now: () => number): Promise<DecodeResult> {
  const { data, width, height } = image;
  if (width < 1 || height < 1 || data.length !== width * height * 4) {
    return { ok: false, error: 'not-image' };
  }
  if (width * height > MAX_DECODE_PIXELS) return { ok: false, error: 'too-large' };

  const start = now();
  try {
    const first = await scan(image, false);
    for (const { position } of first) paintOver(image, position);
    const second = await scan(image, true);
    const codes = [...first, ...second].slice(0, READER_OPTIONS.maxNumberOfSymbols);
    return { ok: true, codes: codes.map(toDecodedCode), ms: now() - start };
  } catch {
    return { ok: false, error: 'decoder-failed' };
  }
}

async function scan(image: PixelImage, tryDenoise: boolean): Promise<ReadResult[]> {
  const results = await readBarcodes(image as ImageData, {
    ...READER_OPTIONS,
    formats: [...READER_OPTIONS.formats],
    tryDenoise,
  });
  return results.filter((result) => result.isValid);
}

function toDecodedCode(result: ReadResult): DecodedCode {
  const { bytes, position, format, contentType } = result;
  const utf8 = decodeUtf8(bytes);
  return {
    // Without a character set in the code, the decoder has to guess. Valid UTF-8 is the best guess.
    text: utf8 !== null && !result.hasECI ? utf8 : result.text,
    bytes,
    isUtf8: utf8 !== null,
    isBinary: contentType === 'Binary' || contentType === 'UnknownECI',
    position,
    format,
    ...readDetails(result.extra),
  };
}

/** The decoder gives the version and error correction level as a JSON text. */
function readDetails(extra: string): Pick<DecodedCode, 'ecLevel' | 'version'> {
  try {
    const { ECLevel, Version } = JSON.parse(extra) as Record<string, unknown>;
    const version = Number.parseInt(String(Version), 10);
    return {
      ...(typeof ECLevel === 'string' ? { ecLevel: ECLevel } : {}),
      ...(Number.isNaN(version) ? {} : { version }),
    };
  } catch {
    return {};
  }
}

function decodeUtf8(bytes: Uint8Array): string | null {
  try {
    return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes);
  } catch {
    return null;
  }
}

/** Fills the four-sided area of a code with white, row by row. */
export function paintOver(image: PixelImage, position: DecodedCode['position']): void {
  const { topLeft, topRight, bottomRight, bottomLeft } = position;
  const edges = [
    [topLeft, topRight],
    [topRight, bottomRight],
    [bottomRight, bottomLeft],
    [bottomLeft, topLeft],
  ] as const;
  const rows = edges.map(([corner]) => corner.y);
  const firstRow = Math.max(0, Math.floor(Math.min(...rows)));
  const lastRow = Math.min(image.height - 1, Math.ceil(Math.max(...rows)));

  for (let y = firstRow; y <= lastRow; y++) {
    const crossings = edges
      .filter(([a, b]) => a.y <= y !== b.y <= y)
      .map(([a, b]) => a.x + ((y - a.y) * (b.x - a.x)) / (b.y - a.y));
    if (crossings.length < 2) continue;
    // One pixel more on each side, for soft edges.
    const left = Math.max(0, Math.floor(Math.min(...crossings)) - 1);
    const right = Math.min(image.width, Math.ceil(Math.max(...crossings)) + 2);
    if (left >= right) continue;
    image.data.fill(255, (y * image.width + left) * 4, (y * image.width + right) * 4);
  }
}
