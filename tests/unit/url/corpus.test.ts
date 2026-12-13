import { describe, expect, it } from 'vitest';
import { analyseUrl } from '../../../src/core/url/facts.ts';
import { URL_FACTS } from '../../../src/core/url/url-facts.ts';
import corpus from '../../fixtures/urls.json' with { type: 'json' };

/** In `notFacts`, '*' means: exactly the expected facts and nothing else. */
describe('URL corpus', () => {
  it('is large enough and has every fact', () => {
    expect(corpus.length).toBeGreaterThanOrEqual(120);
    const covered = new Set(corpus.flatMap(({ expectedFacts }) => expectedFacts));
    expect(URL_FACTS.filter((fact) => !covered.has(fact))).toEqual([]);
  });

  it.each(corpus)('$input', ({ input, visit, expectedFacts, notFacts }) => {
    const analysis = analyseUrl(input);
    const facts: string[] = analysis.facts;
    expect(analysis.visitDisplay).toBe(visit);
    if (notFacts.includes('*')) expect([...facts].sort()).toEqual([...expectedFacts].sort());
    else {
      expect(facts).toEqual(expect.arrayContaining(expectedFacts));
      expect(facts.filter((fact) => notFacts.includes(fact))).toEqual([]);
    }
  });
});
