import { Ajv } from 'ajv';
import { describe, expect, it } from 'vitest';
import schema from '../../../data/rules.schema.json' with { type: 'json' };
import { ATOMS } from '../../../src/core/rules/atoms.ts';
import { RULES } from '../../../src/core/rules/rules.ts';
import type { RuleSeverity } from '../../../src/core/rules/types.ts';

const { rules, positives, ignored, levels } = RULES;
const all = [...rules, ...positives];

const POINTS: Record<RuleSeverity, [number, number]> = {
  info: [0, 0],
  low: [1, 15],
  medium: [20, 59],
  high: [40, 100],
};

describe('data/rules.json', () => {
  it('matches its schema', () => {
    const ajv = new Ajv({ allErrors: true });
    expect(ajv.validate(schema, RULES), ajv.errorsText()).toBe(true);
  });

  it('has every id only once', () => {
    const ids = all.map(({ id }) => id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  // A new flag or fact fails here until somebody decides what it means.
  it('uses every flag and fact, or says why not', () => {
    const used = new Set<string>(
      // An atom that only stands in `none` has no meaning of its own yet.
      all.flatMap(({ when }) => [...(when.all ?? []), ...(when.any ?? [])]),
    );
    const left = new Set<string>(ignored.map(({ id }) => id));
    const atoms = Object.values(ATOMS)
      .flat()
      .filter((atom) => !atom.startsWith('type:'));
    expect(atoms.filter((atom) => !used.has(atom) && !left.has(atom))).toEqual([]);
    expect([...left].filter((atom) => used.has(atom))).toEqual([]);
    expect(left.size).toBe(ignored.length);
  });

  it('only cancels rules that are low and about links', () => {
    for (const id of positives.flatMap(({ cancels }) => cancels)) {
      expect(rules.find((rule) => rule.id === id)).toMatchObject({
        severity: 'low',
        scope: 'link',
      });
    }
  });

  it.each(rules)('$id: points, severity and level fit together', (rule) => {
    const { points, severity, minLevel } = rule;
    const [from, to] = POINTS[severity];
    expect(points).toBeGreaterThanOrEqual(from);
    expect(points).toBeLessThanOrEqual(to);
    if (severity === 'high') expect(minLevel).toBeDefined();
    if (severity === 'low' || severity === 'info') expect(minLevel).toBeUndefined();
    // The points alone must give at least the same level.
    if (minLevel) expect(points).toBeGreaterThanOrEqual(levels[minLevel]);
  });
});

/** Words that scare people and explain nothing. */
const FEAR = /\b(?:hack|steal|stolen|scam|fraud|criminal|victim|virus|attack|deadly|urgent|alert)/i;
const ALARM = /\b(?:danger|dangerous|never open|do not open)\b/i;
const CALM = /\b(?:safe|harmless|no problem|nothing to worry)\b/i;

describe('the words of the rules', () => {
  it.each(all)('$id', (rule) => {
    const { title, detail } = rule;
    const severity = 'severity' in rule ? rule.severity : 'info';
    for (const text of [title, detail]) {
      expect(text).toMatch(/^[A-Z]/);
      expect(text).not.toMatch(/[!–—\p{Extended_Pictographic}]|\s{2}/u);
      expect(text).not.toMatch(FEAR);
      // We cannot know that something is safe.
      expect(text).not.toMatch(CALM);
      if (severity !== 'high') expect(text).not.toMatch(ALARM);
      // Numbers: only our own limit, and the examples "0 for o" and "1 for l". No statistics.
      expect(text.replace(/\b10\b|0 for o|1 for l/g, '')).not.toMatch(/\d/);
    }
    expect(title).not.toMatch(/\.$/);
    expect(detail).toMatch(/\.$/);
    // Sentence case: inside a title, only names start with a capital letter.
    expect(title.slice(1)).not.toMatch(/ (?!Wi-Fi)[A-Z][a-z]/);
    // Short sentences are easier for people who learn English.
    for (const sentence of detail.split(/(?<=\.) /)) {
      expect(sentence.split(' ').length, sentence).toBeLessThanOrEqual(30);
    }
  });
});
