import { beforeAll, describe, expect, it } from 'vitest';
import { decodeImage } from '../../../src/core/decode/decode.ts';
import { reportScan } from '../../../src/core/report.ts';
import levels from '../../fixtures/levels.json' with { type: 'json' };
import { expected, prepareDecoder, readPixels } from '../../helpers.ts';

/** [level of the whole photo, one level for each code in alphabetical order] */
const golden: Record<string, string[]> = levels;
const images = expected.filter(({ expect: result }) => result !== 'none');

beforeAll(prepareDecoder);

async function levelsOf(file: string): Promise<string[] | null> {
  const result = await decodeImage(readPixels(file), () => 0);
  if (!result.ok || result.codes.length === 0) return null;
  const { codes, scan } = reportScan(result.codes);
  return [scan.level, ...codes.map(({ assessment }) => assessment.level).sort()];
}

describe('levels of the test images', () => {
  it('has a level for every image with a code', () => {
    expect(Object.keys(golden).sort()).toEqual(images.map(({ file }) => file).sort());
  });

  it.each(images)('$file', async ({ file, expect: result }) => {
    const found = await levelsOf(file);
    // Not every decoder can read the hardest images.
    if (found === null && result === 'best-effort') return;
    expect(found).toEqual(golden[file]);
  });
});
