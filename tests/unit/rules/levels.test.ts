import { describe, expect, it } from 'vitest';
import { reportCode } from '../../../src/core/report.ts';
import attacks from '../../fixtures/attacks.json' with { type: 'json' };
import honest from '../../fixtures/honest.json' with { type: 'json' };
import corpus from '../../fixtures/urls.json' with { type: 'json' };
import { decoded } from '../../rules-helpers.ts';

const assess = (text: string) => reportCode(decoded(text)).assessment;

describe('levels of the URL corpus', () => {
  it.each(corpus)('$input: $expectedLevel', ({ input, expectedLevel }) => {
    expect(assess(input).level).toBe(expectedLevel);
  });
});

describe('attacks', () => {
  it.each(attacks)('$trick: $input: $level', ({ input, level }) => {
    expect(assess(input).level).toBe(level);
  });

  it('warns about at least 95 % of them', () => {
    const warned = attacks.filter(({ level }) => level === 'danger' || level === 'caution');
    expect(attacks.length).toBeGreaterThanOrEqual(80);
    expect(warned.length / attacks.length).toBeGreaterThanOrEqual(0.95);
    // Every attack that we miss has an explanation.
    expect(attacks.filter((entry) => !('missed' in entry))).toEqual(warned);
  });
});

describe('honest codes from real life', () => {
  it.each(honest)('$name: $level', ({ input, level, finding }) => {
    const { level: found, findings } = assess(input);
    expect(found).toBe(level);
    if (finding) expect(findings.map(({ ruleId }) => ruleId)).toContain(finding);
  });

  it('are never "Likely dangerous"', () => {
    expect(honest.map(({ level }) => level)).not.toContain('danger');
  });
});
