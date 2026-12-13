import { readFileSync } from 'node:fs';
import jpeg from 'jpeg-js';
import { PNG } from 'pngjs';
import { prepareZXingModule } from 'zxing-wasm/reader';
import type { PixelImage } from '../src/core/decode/types.ts';
import type { PayloadType } from '../src/core/payload/types.ts';

export const FIXTURES = 'tests/fixtures/qr';

export interface Expected {
  file: string;
  group: string;
  expect: 'decode' | 'best-effort' | 'none';
  /** `bytesHex` is set for content that is not UTF-8, `text` for all other content. */
  codes: { text: string | null; bytesHex: string | null }[];
  /** Only in the group 'payload'. */
  payloadType?: PayloadType;
  pixelSha256: string;
}

export const expected = JSON.parse(readFileSync(`${FIXTURES}/expected.json`, 'utf8')) as Expected[];

export const toHex = (bytes: Uint8Array) => Buffer.from(bytes).toString('hex');

/** The exact bytes of every code, in a fixed order. */
export const expectedBytes = ({ codes }: Expected) =>
  codes.map(({ text, bytesHex }) => bytesHex ?? toHex(Buffer.from(text ?? ''))).sort();

export function readPixels(file: string): PixelImage {
  const bytes = readFileSync(`${FIXTURES}/${file}`);
  const { data, width, height } = file.endsWith('.jpg')
    ? jpeg.decode(bytes, { useTArray: true })
    : PNG.sync.read(bytes);
  return { data: new Uint8ClampedArray(data), width, height };
}

/** Node cannot fetch the wasm file from a site, so the tests read it from disk. */
export function prepareDecoder() {
  const wasm = readFileSync('node_modules/zxing-wasm/dist/reader/zxing_reader.wasm');
  return prepareZXingModule({
    overrides: { wasmBinary: new Uint8Array(wasm).buffer },
    fireImmediately: true,
  });
}

/** A decoded code with this text, for tests that do not need an image. */
export const textCode = (text: string) => ({
  text,
  bytes: new TextEncoder().encode(text),
  isBinary: false,
});
