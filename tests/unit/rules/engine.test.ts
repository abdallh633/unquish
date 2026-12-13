import { describe, expect, it } from 'vitest';
import type { PayloadFlag } from '../../../src/core/payload/flags.ts';
import type { PayloadType } from '../../../src/core/payload/types.ts';
import type { AnalysedCode, LinkReport } from '../../../src/core/report.ts';
import { assessCode, assessScan } from '../../../src/core/rules/engine.ts';
import type { Rule, RuleSet } from '../../../src/core/rules/types.ts';
import type { UrlFact } from '../../../src/core/url/url-facts.ts';
import { fakeCode, fakeLink, square } from '../../rules-helpers.ts';

const rule = (id: string, points: number, when: Rule['when'], more: Partial<Rule> = {}): Rule => ({
  id,
  scope: id.split('.')[0] as Rule['scope'],
  when,
  points,
  severity: 'low',
  title: id,
  detail: id,
  ...more,
});

const ruleSet = (rules: Rule[], positives: RuleSet['positives'] = []): RuleSet => ({
  version: 1,
  levels: { caution: 20, danger: 60 },
  rules,
  positives,
  ignored: [],
});

const links = (...facts: UrlFact[][]): LinkReport[] => facts.map((list) => fakeLink(list));
const code = (
  type: PayloadType,
  { flags = [], links: list = [] }: { flags?: PayloadFlag[]; links?: LinkReport[] } = {},
): AnalysedCode => fakeCode({ type, flags, links: list });
const ids = (list: readonly { ruleId: string }[]) => list.map(({ ruleId }) => ruleId);

describe('conditions', () => {
  const rules = ruleSet([
    rule('link.all', 1, { all: ['fact:url.http', 'fact:host.ipv4'] }),
    rule('link.any', 1, { any: ['fact:url.http', 'fact:host.ipv4'] }),
    rule('link.none', 1, { all: ['fact:url.http'], none: ['fact:host.ipv4'] }),
    rule('link.mixed', 1, {
      all: ['fact:url.http'],
      any: ['fact:url.very-long', 'fact:host.ipv4'],
      none: ['fact:url.userinfo'],
    }),
  ]);
  it.each<[UrlFact[], string[]]>([
    [[], []],
    [['url.http'], ['link.any', 'link.none']],
    [['host.ipv4'], ['link.any']],
    [
      ['url.http', 'host.ipv4'],
      ['link.all', 'link.any', 'link.mixed'],
    ],
    [
      ['url.http', 'host.ipv4', 'url.userinfo'],
      ['link.all', 'link.any'],
    ],
  ])('%j', (facts, expected) => {
    expect(ids(assessCode(code('url', { links: links(facts) }), rules).findings)).toEqual(expected);
  });

  it('keeps the scopes apart', () => {
    const rules = ruleSet([
      rule('payload.type', 1, { all: ['type:wifi'] }),
      rule('payload.flag', 1, { all: ['type:wifi', 'flag:wifi.open'] }),
      rule('link.http', 1, { all: ['fact:url.http'] }),
      rule('scan.many', 1, { all: ['scan:scan.multiple-codes'] }),
    ]);
    const wifi = code('wifi', { flags: ['wifi.open'], links: links(['url.http']) });
    expect(assessCode(wifi, rules).findings.map(({ ruleId, source }) => [ruleId, source])).toEqual([
      ['payload.type', 'payload'],
      ['payload.flag', 'payload'],
      ['link.http', 'link'],
    ]);
  });
});

describe('groups', () => {
  const rules = ruleSet([
    rule('link.weak', 10, { all: ['fact:host.punycode'] }, { group: 'trick' }),
    rule('link.strong', 30, { all: ['fact:host.mixed-script'] }, { group: 'trick' }),
    rule('link.equal', 30, { all: ['fact:brand.homograph'] }, { group: 'trick' }),
    rule('link.other', 5, { all: ['fact:url.http'] }),
  ]);

  it('counts and shows only the strongest rule of a group', () => {
    const facts: UrlFact[] = ['host.punycode', 'host.mixed-script', 'brand.homograph', 'url.http'];
    const { score, findings } = assessCode(code('url', { links: links(facts) }), rules);
    expect(score).toBe(35);
    expect(ids(findings)).toEqual(['link.strong', 'link.other']);
  });

  it('uses a group for each link alone', () => {
    const both = links(['host.punycode'], ['host.mixed-script']);
    const { score, findings } = assessCode(code('text', { links: both }), rules);
    expect(score).toBe(30);
    expect(findings.map(({ ruleId, linkIndex }) => [ruleId, linkIndex])).toEqual([
      ['link.strong', 1],
      ['link.weak', 0],
    ]);
  });

  it('keeps the lowest level of a weaker rule in the group', () => {
    const floor = ruleSet([
      rule('link.weak', 10, { all: ['fact:url.http'] }, { group: 'a', minLevel: 'danger' }),
      rule('link.strong', 12, { all: ['fact:url.http'] }, { group: 'a' }),
    ]);
    expect(assessCode(code('url', { links: links(['url.http']) }), floor).level).toBe('danger');
  });
});

describe('score and level', () => {
  const rules = ruleSet([
    rule('payload.flag', 15, { all: ['flag:unicode.control'] }),
    rule('link.19', 19, { all: ['fact:url.http'] }),
    rule('link.20', 20, { all: ['fact:host.ipv4'] }),
    rule('link.59', 59, { all: ['fact:url.userinfo'] }),
    rule('link.60', 60, { all: ['fact:host.ipv6'] }),
    rule('link.floor', 0, { all: ['fact:url.very-long'] }, { minLevel: 'caution' }),
    rule('link.info', 0, { all: ['fact:service.shortener'] }, { severity: 'info' }),
  ]);
  it.each<[UrlFact[], number, string]>([
    [[], 0, 'safe'],
    [['service.shortener'], 0, 'info'],
    [['url.http'], 19, 'info'],
    [['host.ipv4'], 20, 'caution'],
    [['url.userinfo'], 59, 'caution'],
    [['host.ipv6'], 60, 'danger'],
    [['url.very-long'], 0, 'caution'],
    [['url.very-long', 'host.ipv6'], 60, 'danger'],
    [['host.ipv6', 'url.userinfo'], 100, 'danger'],
  ])('%j: score %i, %s', (facts, score, level) => {
    expect(assessCode(code('url', { links: links(facts) }), rules)).toMatchObject({ score, level });
  });

  it('takes the worst link and a little for every other risky link', () => {
    const http: UrlFact[] = ['url.http'];
    const ip: UrlFact[] = ['host.ipv4'];
    const score = (...facts: UrlFact[][]) =>
      assessCode(code('text', { links: links(...facts) }), rules).score;
    expect(score(http, http, http)).toBe(19);
    expect(score(ip, http)).toBe(20);
    expect(score(http, ip, ip)).toBe(25);
    expect(score(ip, ip, ip)).toBe(30);
    expect(score(ip, ip, ip, ip, ip)).toBe(30);
  });

  it('adds the points of the payload', () => {
    const both = code('url', { flags: ['unicode.control'], links: links(['url.http']) });
    expect(assessCode(both, rules)).toMatchObject({ score: 34, level: 'caution' });
  });

  it('never says "No warning signs" about other content than links and text', () => {
    expect(assessCode(code('url', { links: links([]) }), rules).level).toBe('safe');
    expect(assessCode(code('text'), rules).level).toBe('safe');
    for (const type of ['wifi', 'emvco', 'tel', 'app-link', 'binary'] as const) {
      expect(assessCode(code(type), rules)).toMatchObject({ level: 'info', findings: [] });
    }
  });
});

describe('links inside links', () => {
  const rules = ruleSet([
    rule('link.bad', 70, { all: ['fact:brand.homograph'] }, { severity: 'high' }),
    rule('link.http', 5, { all: ['fact:url.http'] }),
  ]);

  it('rates them like every other link', () => {
    const inner = fakeLink(['url.http'], { nested: [fakeLink(['brand.homograph'])] });
    const list = [fakeLink([]), fakeLink([], { nested: [inner] })];
    const { level, findings } = assessCode(code('text', { links: list }), rules);
    expect(level).toBe('danger');
    expect(findings.map(({ ruleId, source, linkIndex }) => [ruleId, source, linkIndex])).toEqual([
      ['link.bad', 'nested-link', 1],
      ['link.http', 'nested-link', 1],
    ]);
  });
});

describe('findings', () => {
  const rules = ruleSet([
    rule('link.low-first', 5, { all: ['fact:url.http'] }),
    rule('link.info', 0, { all: ['fact:url.http'] }, { severity: 'info' }),
    rule('link.low-second', 5, { all: ['fact:url.http'] }),
    rule('link.low-more', 9, { all: ['fact:url.http'] }),
    rule('link.high', 40, { all: ['fact:url.http'] }, { severity: 'high' }),
    rule('link.medium', 50, { all: ['fact:url.http'] }, { severity: 'medium' }),
  ]);

  it('come in the order of severity, points and the file', () => {
    const result = assessCode(code('url', { links: links(['url.http']) }), rules);
    expect(ids(result.findings)).toEqual([
      'link.high',
      'link.medium',
      'link.low-more',
      'link.low-first',
      'link.low-second',
      'link.info',
    ]);
    expect(result.headlineRuleId).toBe('link.high');
    expect(assessCode(code('url', { links: links([]) }), rules).headlineRuleId).toBeNull();
  });

  it('show every rule once, for the first link that has it', () => {
    const list = links([], ['url.http'], ['url.http']);
    const { findings } = assessCode(code('contact', { links: list }), rules);
    expect(findings).toHaveLength(6);
    expect(new Set(findings.map(({ linkIndex }) => linkIndex))).toEqual(new Set([1]));
  });

  it('have the part of the link that shows it, or the name of the brand', () => {
    const set = ruleSet([
      rule('link.host', 1, { all: ['fact:url.http', 'fact:host.mixed-script'] }),
      rule('link.brand', 1, { any: ['fact:brand.typosquat', 'fact:brand.homograph'] }),
    ]);
    const link = fakeLink(['url.http', 'host.mixed-script', 'brand.homograph'], {
      evidence: { 'host.mixed-script': 'nоrthwind', 'brand.homograph': 'paypal' },
    });
    const { findings } = assessCode(code('url', { links: [link] }), set);
    expect(findings.map(({ evidence }) => evidence)).toEqual(['nоrthwind', 'PayPal']);
  });
});

describe('good signs', () => {
  const rules = ruleSet(
    [
      rule('link.long', 8, { all: ['fact:url.very-long'] }),
      rule('link.http', 8, { all: ['fact:url.http'] }),
      rule('link.file', 25, { all: ['fact:path.download-file'] }, { severity: 'medium' }),
      rule('link.bad', 40, { all: ['fact:url.userinfo'] }, { severity: 'high' }),
    ],
    [
      {
        id: 'link.official',
        when: { all: ['fact:brand.official-domain'], none: ['fact:service.free-hosting'] },
        // 'link.file' is not low, so it must stay.
        cancels: ['link.long', 'link.file'],
        title: 'Official',
        detail: 'Official',
      },
    ],
  );
  const assess = (...facts: UrlFact[][]) =>
    assessCode(code(facts.length > 1 ? 'text' : 'url', { links: links(...facts) }), rules);

  it('cancel only the low findings on their list', () => {
    const result = assess(['url.very-long', 'brand.official-domain']);
    expect(result).toMatchObject({ level: 'safe', score: 0, findings: [] });
    expect(ids(result.positives)).toEqual(['link.official']);
    const more = assess([
      'url.http',
      'url.very-long',
      'path.download-file',
      'brand.official-domain',
    ]);
    expect(ids(more.findings)).toEqual(['link.file', 'link.http']);
    expect(more.level).toBe('caution');
  });

  it('do nothing next to a high finding', () => {
    const result = assess(['url.very-long', 'url.userinfo', 'brand.official-domain']);
    expect(result).toMatchObject({ score: 48, positives: [] });
  });

  it('do not count on free hosting', () => {
    const result = assess(['url.very-long', 'service.free-hosting', 'brand.official-domain']);
    expect(result).toMatchObject({ score: 8, positives: [] });
  });

  it('help only their own link, and are shown only if they are true for all links', () => {
    const one = assess(['url.very-long', 'brand.official-domain'], ['url.very-long']);
    expect(one).toMatchObject({ score: 8, positives: [] });
    const both = assess(['brand.official-domain'], ['brand.official-domain']);
    expect(ids(both.positives)).toEqual(['link.official']);
  });
});

describe('assessScan', () => {
  const rules = ruleSet([
    rule('scan.sticker', 80, { all: ['scan:scan.overlapping-destinations'] }, { group: 'codes' }),
    rule('scan.overlap', 30, { all: ['scan:scan.overlapping-codes'] }, { group: 'codes' }),
    rule('scan.different', 2, { all: ['scan:scan.different-destinations'] }, { group: 'codes' }),
    rule('scan.many', 1, { all: ['scan:scan.multiple-codes'] }, { group: 'codes' }),
    rule('link.http', 25, { all: ['fact:url.http'] }),
  ]);
  const at = (x: number, site: string | null, facts: UrlFact[] = []) => {
    const analysed = fakeCode({
      type: site === null ? 'wifi' : 'url',
      text: `${String(site)} ${String(x)}`,
      links: site === null ? [] : [fakeLink(facts, { site })],
      position: square(x, 0, 100),
    });
    return { ...analysed, assessment: assessCode(analysed, rules) };
  };

  it('says nothing about one code', () => {
    expect(assessScan([at(0, 'a.test')], rules)).toEqual({
      level: 'safe',
      score: 0,
      findings: [],
      headlineRuleId: null,
    });
    expect(assessScan([], rules).level).toBe('safe');
  });

  it.each([
    ['apart, same website', [at(0, 'a.test'), at(300, 'a.test')], 'scan.many', 'info'],
    ['apart, two websites', [at(0, 'a.test'), at(300, 'b.test')], 'scan.different', 'info'],
    ['apart, a link and a Wi-Fi', [at(0, 'a.test'), at(300, null)], 'scan.many', 'info'],
    ['overlapping, same website', [at(0, 'a.test'), at(50, 'a.test')], 'scan.overlap', 'caution'],
    ['overlapping, a link and a Wi-Fi', [at(0, 'a.test'), at(50, null)], 'scan.overlap', 'caution'],
    ['overlapping, two websites', [at(0, 'a.test'), at(50, 'b.test')], 'scan.sticker', 'danger'],
    // The third code leads somewhere else, but nothing is stuck on it.
    [
      'overlapping, and another website far away',
      [at(0, 'a.test'), at(50, 'a.test'), at(400, 'b.test')],
      'scan.overlap',
      'caution',
    ],
  ])('%s', (_, reports, headline, level) => {
    const scan = assessScan(reports, rules);
    expect(scan).toMatchObject({ level, headlineRuleId: headline });
    expect(scan.findings.every(({ source }) => source === 'scan')).toBe(true);
  });

  it('ignores a code that was found twice', () => {
    const twice = at(0, 'a.test');
    expect(assessScan([twice, twice], rules).headlineRuleId).toBe('scan.many');
  });

  it('is never lower than the worst code', () => {
    const scan = assessScan([at(0, 'a.test'), at(300, 'a.test', ['url.http'])], rules);
    expect(scan).toMatchObject({ level: 'caution', score: 25 });
  });
});
