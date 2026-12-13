import type { DecodedCode, Point } from '../decode/types.ts';

export type Corners = DecodedCode['position'];

const pointsOf = ({ topLeft, topRight, bottomRight, bottomLeft }: Corners): readonly Point[] => [
  topLeft,
  topRight,
  bottomRight,
  bottomLeft,
];

/** Every side with its two end points. */
const sidesOf = (shape: readonly Point[]) =>
  shape.map((from, i): [Point, Point] => [from, shape[(i + 1) % shape.length] ?? from]);

function area(shape: readonly Point[]): number {
  const twice = sidesOf(shape).reduce((sum, [a, b]) => sum + a.x * b.y - b.x * a.y, 0);
  return Math.abs(twice) / 2;
}

/** Counts how often a line from the point to the right crosses a side. Odd means inside. */
const contains = (shape: readonly Point[], { x, y }: Point): boolean =>
  sidesOf(shape).filter(
    ([a, b]) => a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x,
  ).length %
    2 ===
  1;

/** On which side of the line a–b the point lies. */
const turn = (a: Point, b: Point, point: Point) =>
  Math.sign((b.x - a.x) * (point.y - a.y) - (b.y - a.y) * (point.x - a.x));

const cross = ([a, b]: [Point, Point], [c, d]: [Point, Point]) =>
  turn(a, b, c) * turn(a, b, d) < 0 && turn(c, d, a) * turn(c, d, b) < 0;

function distanceToSide(point: Point, [a, b]: [Point, Point]): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const length = dx * dx + dy * dy;
  const along = length === 0 ? 0 : ((point.x - a.x) * dx + (point.y - a.y) * dy) / length;
  const t = Math.min(1, Math.max(0, along));
  return Math.hypot(point.x - a.x - t * dx, point.y - a.y - t * dy);
}

/** The smallest gap between two codes in pixels. 0 if they overlap or one is inside the other. */
export function gapBetween(one: Corners, two: Corners): number {
  const a = pointsOf(one);
  const b = pointsOf(two);
  const sidesA = sidesOf(a);
  const sidesB = sidesOf(b);
  if (
    a.some((point) => contains(b, point)) ||
    b.some((point) => contains(a, point)) ||
    sidesA.some((side) => sidesB.some((other) => cross(side, other)))
  ) {
    return 0;
  }
  return Math.min(
    ...a.flatMap((point) => sidesB.map((side) => distanceToSide(point, side))),
    ...b.flatMap((point) => sidesA.map((side) => distanceToSide(point, side))),
  );
}

/**
 * The QR standard asks for an empty border of 4 modules around every code. Two printed codes
 * therefore have 8 modules between them, which is more than 10 % of the width up to version 15.
 * Less space means that one of them was probably added later.
 */
const MIN_GAP = 0.1;

export function areOverlapping(one: Corners, two: Corners): boolean {
  const width = Math.sqrt(Math.min(area(pointsOf(one)), area(pointsOf(two))));
  // Not a number, or a line: the decoder gave no useful position.
  if (!(width > 0)) return false;
  return gapBetween(one, two) < width * MIN_GAP;
}
