import { createHash } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import { decodeImage, paintOver } from '../../src/core/decode/decode.ts';
import { fitSize, MAX_DECODE_PIXELS } from '../../src/core/decode/options.ts';
import { expected, expectedBytes, prepareDecoder, readPixels, toHex } from '../helpers.ts';

beforeAll(prepareDecoder);

async function decode(file: string) {
  const result = await decodeImage(readPixels(file), () => 0);
  if (!result.ok) throw new Error(result.error);
  return result.codes;
}

describe('test images', () => {
  it('covers every kind of result', () => {
    expect(new Set(expected.map((entry) => entry.expect))).toEqual(
      new Set(['decode', 'best-effort', 'none']),
    );
  });

  it.each(expected.filter(({ file }) => file.endsWith('.png')))(
    '$file has the pixels of the answer key',
    ({ file, pixelSha256 }) => {
      const hash = createHash('sha256').update(readPixels(file).data).digest('hex');
      expect(hash).toBe(pixelSha256);
    },
  );

  it.each(expected)('$file ($expect)', async (entry) => {
    const codes = await decode(entry.file);
    if (entry.expect === 'best-effort' && codes.length === 0) {
      console.info(`best-effort, not found in Node: ${entry.file}`);
      return;
    }
    expect(codes.map(({ bytes }) => toHex(bytes)).sort()).toEqual(expectedBytes(entry));
    const texts = entry.codes.flatMap(({ text }) => text ?? []);
    expect(codes.filter(({ isUtf8 }) => isUtf8).map(({ text }) => text)).toEqual(
      expect.arrayContaining(texts),
    );
  });
});

describe('decoded code', () => {
  it('has all details', async () => {
    const [code] = await decode('clean/url-ecc-m.png');
    expect(code).toMatchObject({
      text: 'https://shop.example/menu',
      isUtf8: true,
      isBinary: false,
      format: 'QRCode',
      ecLevel: 'M',
      version: 2,
    });
    expect(code?.position.topLeft.x).toBeCloseTo(24, -1);
  });

  it('tells data from old text encodings', async () => {
    expect((await decode('binary/not-utf8.png'))[0]).toMatchObject({
      isUtf8: false,
      isBinary: true,
    });
    expect((await decode('binary/latin1-text.png'))[0]).toMatchObject({
      text: 'Café Northwind, Straße 5',
      isUtf8: false,
      isBinary: false,
    });
  });
});

describe('limits', () => {
  it('refuses sizes that do not match the pixels', async () => {
    const data = new Uint8ClampedArray(16);
    for (const [width, height] of [
      [3, 3],
      [0, 0],
      [-2, -2],
      [NaN, 2],
    ] as const) {
      expect(await decodeImage({ data, width, height }, () => 0)).toEqual({
        ok: false,
        error: 'not-image',
      });
    }
  });

  it('scales large photos down and keeps small ones', () => {
    expect(fitSize(800, 600)).toEqual({ width: 800, height: 600 });
    expect(fitSize(4000, 4000)).toEqual({ width: 4000, height: 4000 });
    const { width, height } = fitSize(8064, 6048);
    expect(width * height).toBeLessThanOrEqual(MAX_DECODE_PIXELS);
    expect(width / height).toBeCloseTo(4 / 3, 2);
    expect(fitSize(1_000_000, 100, 1000).height).toBeGreaterThanOrEqual(1);
  });
});

it('paints over a tilted area only', () => {
  const size = 20;
  const image = { data: new Uint8ClampedArray(size * size * 4), width: size, height: size };
  paintOver(image, {
    topLeft: { x: 10, y: 2 },
    topRight: { x: 18, y: 10 },
    bottomRight: { x: 10, y: 18 },
    bottomLeft: { x: 2, y: 10 },
  });
  const pixel = (x: number, y: number) => image.data[(y * size + x) * 4];
  expect(pixel(10, 10)).toBe(255);
  expect(pixel(4, 10)).toBe(255);
  expect(pixel(3, 3)).toBe(0);
  expect(pixel(17, 17)).toBe(0);
});
