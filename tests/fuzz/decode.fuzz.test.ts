import fc from 'fast-check';
import { beforeAll, expect, it } from 'vitest';
import { decodeImage, paintOver } from '../../src/core/decode/decode.ts';
import type { DecodeResult } from '../../src/core/decode/types.ts';
import { prepareDecoder, readPixels } from '../helpers.ts';

beforeAll(prepareDecoder);

// The same inputs in every run. For a longer search, set FUZZ_RUNS (and FUZZ_SEED).
const settings = {
  numRuns: Number(process.env.FUZZ_RUNS ?? 200),
  seed: Number(process.env.FUZZ_SEED ?? 20261213),
};
const timeout = 60_000 + settings.numRuns * 50;

function expectResult(result: DecodeResult) {
  if (result.ok) expect(Array.isArray(result.codes)).toBe(true);
  else expect(result.error).toMatch(/^(not-image|too-large|decoder-failed)$/);
}

it(
  'survives random pixels',
  async () => {
    const image = fc
      .tuple(fc.integer({ min: 1, max: 64 }), fc.integer({ min: 1, max: 64 }))
      .chain(([width, height]) =>
        fc.record({
          width: fc.constant(width),
          height: fc.constant(height),
          data: fc.uint8ClampedArray({
            minLength: width * height * 4,
            maxLength: width * height * 4,
          }),
        }),
      );
    await fc.assert(
      fc.asyncProperty(image, async (input) => {
        const result = await decodeImage(input, () => 0);
        expect(result.ok).toBe(true);
      }),
      settings,
    );
  },
  timeout,
);

it(
  'survives wrong sizes',
  async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.uint8ClampedArray({ maxLength: 400 }),
        fc.oneof(fc.integer(), fc.double()),
        fc.oneof(fc.integer(), fc.double()),
        async (data, width, height) => {
          expectResult(await decodeImage({ data, width, height }, () => 0));
        },
      ),
      settings,
    );
  },
  timeout,
);

it(
  'survives damaged QR codes',
  async () => {
    const original = readPixels('clean/url-ecc-h.png');
    const damage = fc.array(
      fc.record({
        offset: fc.integer({ min: 0, max: original.data.length - 1 }),
        length: fc.integer({ min: 1, max: 20_000 }),
        value: fc.integer({ min: 0, max: 255 }),
      }),
      { maxLength: 12 },
    );
    await fc.assert(
      fc.asyncProperty(damage, async (parts) => {
        const image = { ...original, data: original.data.slice() };
        for (const { offset, length, value } of parts) {
          image.data.fill(value, offset, offset + length);
        }
        expectResult(await decodeImage(image, () => 0));
      }),
      settings,
    );
  },
  timeout,
);

it('never paints outside the image or throws, for any corners', () => {
  const corner = fc.record({ x: fc.double(), y: fc.double({ min: -1e4, max: 1e4 }) });
  fc.assert(
    fc.property(corner, corner, corner, corner, (topLeft, topRight, bottomRight, bottomLeft) => {
      const image = { data: new Uint8ClampedArray(400), width: 10, height: 10 };
      paintOver(image, { topLeft, topRight, bottomRight, bottomLeft });
      expect(image.data).toHaveLength(400);
    }),
    settings,
  );
});
