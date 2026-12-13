import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { analyseUrl, type UrlAnalysis } from '../../src/core/url/facts.ts';
import { hostToUnicode } from '../../src/core/url/host.ts';
import { URL_FACTS } from '../../src/core/url/url-facts.ts';

// The same inputs in every run. For a longer search, set FUZZ_RUNS (and FUZZ_SEED).
const settings = {
  numRuns: Number(process.env.FUZZ_RUNS ?? 500),
  seed: Number(process.env.FUZZ_SEED ?? 20261213),
};
const timeout = 60_000 + settings.numRuns * 20;

const STARTS = [
  'https://',
  'http://',
  'HTTPS:\\\\',
  'https:',
  '//',
  '',
  'intent://',
  'ftp://',
  ' \t',
];
const PARTS = [
  'a', 'www.', '.', '..', '-', '@', ':', '/', '//', '\\', '?', '#', '&', '=', ';', '%', '%2F', '%25', '%2540', '%6c',
  'xn--', 'xn--80ak6aa92e', 'xn--a', '1', '127.1', '0x7f.1', '2130706433', '[::1]', ':443', ':99999', 'paypal',
  'paypal.com', 'paypa1', 'maybank', 'apple', 'dhl', 'login', 'refund', 'city', 'github.io', 'com', '.com', '.test',
  '.gov.my', 'bit.ly', 'url=', 'redirect=', 'https://b.test', 'https%3A%2F%2Fb.test', '.apk', '/ipfs/', 'о', 'е', 'ü',
  'β', '東京', 'مثال', 'ｅ', '。', '\u00ad', '\u200d', '\u202e', '\ud800', '\u{1f600}', ' ', '\n', '\u0000',
]; // prettier-ignore

function expectValid(analysis: UrlAnalysis, depth = 0) {
  const { link, facts, evidence, anatomy, nested } = analysis;
  for (const fact of facts) expect(URL_FACTS).toContain(fact);
  for (const fact of Object.keys(evidence)) expect(facts).toContain(fact);
  for (const { text, marks } of anatomy) {
    expect(text).not.toBe('');
    for (const { start, end, fact } of marks) {
      expect(facts).toContain(fact);
      expect(start).toBeGreaterThanOrEqual(0);
      expect(end).toBeGreaterThan(start);
      expect(end).toBeLessThanOrEqual(text.length);
    }
  }
  // Together, the parts are the address that the browser opens, with a readable host.
  const shown = anatomy.map(({ text }) => text).join('');
  if (link.href === null) expect(shown).toBe(link.input);
  else if (link.hostAscii === null || link.hostKind !== 'domain') expect(shown).toBe(link.href);
  else
    expect(shown).toBe(
      link.href.replace(link.hostAscii, () => hostToUnicode(link.hostAscii ?? '')),
    );
  expect(depth).toBeLessThanOrEqual(2);
  for (const inner of nested) expectValid(inner, depth + 1);
}

describe('analyseUrl', () => {
  it.each([
    ['any text', fc.string()],
    ['any Unicode text', fc.string({ unit: 'binary', maxLength: 200 })],
    [
      'parts of links',
      fc
        .tuple(fc.constantFrom(...STARTS), fc.array(fc.constantFrom(...PARTS), { maxLength: 14 }))
        .map(([start, parts]) => start + parts.join('')),
    ],
    ['web addresses', fc.webUrl({ withFragments: true, withQueryParameters: true })],
  ])(
    'never fails on %s',
    (_, arbitrary) => {
      fc.assert(
        fc.property(arbitrary, (text) => {
          expectValid(analyseUrl(text));
        }),
        settings,
      );
    },
    timeout,
  );

  const slow = [
    'https://',
    'https://a.test/',
    'https://a.test/?',
    'https://a.test/?url=',
    'https://a.test@',
    '',
  ];
  const longest = slow.flatMap((start) =>
    [
      ...PARTS,
      'a.',
      'paypal-',
      'paypal.com/',
      'url=https://a.test&',
      'u=//a.test/?u=',
      'citylogin',
    ].map((part) => [start, part] as const),
  );
  it('is fast for the longest texts', () => {
    const times = longest.map(([start, part]) => {
      const input = (start + part.repeat(8192)).slice(0, 8192);
      let best = Infinity;
      // The best of three, because the computer may be busy with other things.
      for (let i = 0; i < 3; i++) {
        const before = performance.now();
        analyseUrl(input);
        best = Math.min(best, performance.now() - before);
      }
      return { input: `${start} + ${part}`, ms: best };
    });
    expect(times.filter(({ ms }) => ms >= 50)).toEqual([]);
  }, 60_000);
});
