import { describe, expect, it } from 'vitest';
import { areOverlapping, gapBetween } from '../../../src/core/rules/overlap.ts';
import { square } from '../../rules-helpers.ts';

describe('gapBetween', () => {
  it.each([
    ['side by side', square(0, 0, 100), square(130, 0, 100), 30],
    ['above each other', square(0, 0, 100), square(0, 150, 100), 50],
    ['corner to corner', square(0, 0, 100), square(130, 140, 100), 50],
    ['touching', square(0, 0, 100), square(100, 0, 100), 0],
    ['half over it', square(0, 0, 100), square(50, 50, 100), 0],
    ['small one inside', square(0, 0, 100), square(40, 40, 20), 0],
    ['the same place', square(0, 0, 100), square(0, 0, 100), 0],
    // No corner is inside the other one, but the sides cross.
    ['a star', square(0, 0, 100), square(0, 0, 100, 45), 0],
    ['rotated and near', square(0, 0, 100), square(150, 0, 100, 45), 50 - (Math.SQRT2 - 1) * 50],
    ['rotated and over it', square(0, 0, 100), square(115, 0, 100, 45), 0],
    ['both rotated', square(0, 0, 100, 30), square(60, 60, 100, 75), 0],
  ])('%s', (_, a, b, gap) => {
    expect(gapBetween(a, b)).toBeCloseTo(gap, 6);
    expect(gapBetween(b, a)).toBeCloseTo(gap, 6);
  });
});

describe('areOverlapping', () => {
  it.each([
    ['one over the other', square(0, 0, 100), square(60, 60, 50), true],
    ['closer than any printed pair', square(0, 0, 100), square(109, 0, 100), true],
    ['printed next to each other', square(0, 0, 100), square(111, 0, 100), false],
    // The smaller code decides.
    ['a small sticker near a large code', square(0, 0, 400), square(405, 0, 60), true],
    ['a small code next to a large one', square(0, 0, 400), square(410, 0, 60), false],
    ['far away and rotated', square(0, 0, 100, 20), square(300, 200, 100, 65), false],
  ])('%s', (_, a, b, expected) => {
    expect(areOverlapping(a, b)).toBe(expected);
    expect(areOverlapping(b, a)).toBe(expected);
  });

  it('says no if a position is not useful', () => {
    expect(areOverlapping(square(0, 0, 0), square(0, 0, 100))).toBe(false);
    expect(areOverlapping(square(Number.NaN, 0, 100), square(0, 0, 100))).toBe(false);
  });
});
