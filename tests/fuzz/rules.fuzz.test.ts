import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { PAYLOAD_FLAGS } from '../../src/core/payload/flags.ts';
import type { PayloadType } from '../../src/core/payload/types.ts';
import type { LinkReport } from '../../src/core/report.ts';
import { ATOMS } from '../../src/core/rules/atoms.ts';
import { assessCode, assessScan, highestLevel } from '../../src/core/rules/engine.ts';
import { areOverlapping, gapBetween } from '../../src/core/rules/overlap.ts';
import { RULES } from '../../src/core/rules/rules.ts';
import { URL_FACTS } from '../../src/core/url/url-facts.ts';
import { fakeCode, fakeLink } from '../rules-helpers.ts';

// The same inputs in every run. For a longer search, set FUZZ_RUNS (and FUZZ_SEED).
const settings = {
  numRuns: Number(process.env.FUZZ_RUNS ?? 300),
  seed: Number(process.env.FUZZ_SEED ?? 20261213),
};
const timeout = 60_000 + settings.numRuns * 20;

const types = ATOMS.payload
  .filter((atom) => atom.startsWith('type:'))
  .map((atom) => atom.slice('type:'.length) as PayloadType);

const facts = fc.subarray([...URL_FACTS]);
const innerLink = facts.map((list) => fakeLink(list));
const link = fc
  .tuple(facts, fc.array(innerLink, { maxLength: 2 }), fc.constantFrom('a.test', 'b.test'))
  .map(([list, nested, site]): LinkReport => fakeLink(list, { nested, site }));
const number = fc.oneof(fc.double({ min: -50, max: 400, noNaN: true }), fc.double());
const point = fc.record({ x: number, y: number });
const position = fc.record({
  topLeft: point,
  topRight: point,
  bottomRight: point,
  bottomLeft: point,
});
const code = fc
  .record({
    type: fc.constantFrom(...types),
    flags: fc.subarray([...PAYLOAD_FLAGS]),
    links: fc.array(link, { maxLength: 3 }),
    text: fc.string({ maxLength: 3 }),
    position,
  })
  .map(fakeCode);

const SEVERITIES = ['high', 'medium', 'low', 'info'];
const { caution, danger } = RULES.levels;

describe('rules engine', () => {
  it(
    'always gives a valid verdict',
    () => {
      fc.assert(
        fc.property(code, (input) => {
          const result = assessCode(input);
          const { level, score, findings, positives, headlineRuleId } = result;
          expect(assessCode(input)).toEqual(result);
          expect(Number.isInteger(score) && score >= 0 && score <= 100).toBe(true);
          if (score >= danger) expect(level).toBe('danger');
          if (score >= caution) expect(['caution', 'danger']).toContain(level);
          if (level === 'safe') expect(findings).toEqual([]);

          const order = findings.map(({ severity }) => SEVERITIES.indexOf(severity));
          expect(order).toEqual([...order].sort((a, b) => a - b));
          expect(new Set(findings.map(({ ruleId }) => ruleId)).size).toBe(findings.length);
          expect(headlineRuleId).toBe(findings[0]?.ruleId ?? null);
          if (findings[0]?.severity === 'high') {
            expect(positives).toEqual([]);
            expect(['caution', 'danger']).toContain(level);
          }
        }),
        settings,
      );
    },
    timeout,
  );

  it(
    'never gets a lower score when another bad link is added',
    () => {
      fc.assert(
        fc.property(code, (input) => {
          const bad = fakeLink(['brand.homograph', 'url.http']);
          const more = assessCode({ ...input, links: [...input.links, bad] });
          expect(more.level).toBe('danger');
          expect(more.score).toBeGreaterThanOrEqual(danger);
        }),
        settings,
      );
    },
    timeout,
  );

  it(
    'rates any codes at any place in a photo',
    () => {
      fc.assert(
        fc.property(fc.array(code, { maxLength: 5 }), (inputs) => {
          const reports = inputs.map((input) => ({ ...input, assessment: assessCode(input) }));
          const scan = assessScan(reports);
          expect(assessScan(reports)).toEqual(scan);
          expect(scan.score >= 0 && scan.score <= 100).toBe(true);
          const worst = highestLevel(reports.map(({ assessment }) => assessment.level));
          expect(highestLevel([worst, scan.level])).toBe(scan.level);
          // The order of the codes in the photo means nothing.
          expect(assessScan([...reports].reverse())).toEqual(scan);
        }),
        settings,
      );
    },
    timeout,
  );

  it(
    'measures the gap between any two shapes',
    () => {
      fc.assert(
        fc.property(position, position, (a, b) => {
          expect(gapBetween(a, b)).toEqual(gapBetween(b, a));
          expect(areOverlapping(a, b)).toBe(areOverlapping(b, a));
        }),
        settings,
      );
    },
    timeout,
  );
});
