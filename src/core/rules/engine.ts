import type { AnalysedCode, CodeReport, LinkReport } from '../report.ts';
import { brandName } from '../url/lookalike.ts';
import type { UrlFact } from '../url/url-facts.ts';
import type { Atom, ScanFact } from './atoms.ts';
import { areOverlapping } from './overlap.ts';
import { RULES } from './rules.ts';
import type {
  Assessment,
  Condition,
  Finding,
  PositiveRule,
  Rule,
  RuleSet,
  RuleSeverity,
  ScanAssessment,
  SeverityLevel,
} from './types.ts';

const MAX_SCORE = 100;
/** For each more risky link of the same code, next to the worst one. */
const EXTRA_POINTS = 5;
const MAX_EXTRA_POINTS = 10;

const LEVELS: readonly SeverityLevel[] = ['safe', 'info', 'caution', 'danger'];
const SEVERITIES: readonly RuleSeverity[] = ['info', 'low', 'medium', 'high'];

export const highestLevel = (levels: readonly SeverityLevel[]): SeverityLevel =>
  LEVELS[Math.max(0, ...levels.map((level) => LEVELS.indexOf(level)))] ?? 'safe';

type Present = ReadonlySet<Atom>;

const matches = ({ all = [], any = [], none = [] }: Condition, present: Present) =>
  all.every((atom) => present.has(atom)) &&
  (any.length === 0 || any.some((atom) => present.has(atom))) &&
  !none.some((atom) => present.has(atom));

const matching = (scope: Rule['scope'], present: Present, { rules }: RuleSet) =>
  rules.filter((rule) => rule.scope === scope && matches(rule.when, present));

/** Only the strongest rule of each group. If two are equal, the first one in the file. */
function strongest(rules: readonly Rule[]): Rule[] {
  const best = new Map<string, Rule>();
  for (const rule of rules) {
    const key = rule.group ?? rule.id;
    if (rule.points > (best.get(key)?.points ?? -1)) best.set(key, rule);
  }
  return [...best.values()];
}

const sum = (numbers: readonly number[]) => numbers.reduce((total, number) => total + number, 0);
const pointsOf = (rules: readonly Rule[]) => sum(strongest(rules).map(({ points }) => points));

/** The level from the score, and never below `minLevel` of a rule that matches. */
function levelOf(
  score: number,
  rules: readonly Rule[],
  lowest: SeverityLevel,
  { levels }: RuleSet,
): SeverityLevel {
  const fromScore =
    score >= levels.danger ? 'danger' : score >= levels.caution ? 'caution' : 'safe';
  return highestLevel([lowest, fromScore, ...rules.map(({ minLevel }) => minLevel ?? 'safe')]);
}

type FindingText = Pick<Finding, 'source' | 'linkIndex' | 'evidence'>;

const toFinding = ({ id, severity, points, title, detail }: Rule, rest: FindingText): Finding => ({
  ruleId: id,
  severity,
  points,
  title,
  detail,
  ...rest,
});

/** The most important finding first, and every rule only once, for the first link that has it. */
function inOrder(findings: readonly Finding[], { rules }: RuleSet): Finding[] {
  const order = new Map(rules.map(({ id }, i) => [id, i]));
  const once = new Map<string, Finding>();
  for (const finding of findings) {
    if (!once.has(finding.ruleId)) once.set(finding.ruleId, finding);
  }
  return [...once.values()].sort(
    (a, b) =>
      SEVERITIES.indexOf(b.severity) - SEVERITIES.indexOf(a.severity) ||
      b.points - a.points ||
      (order.get(a.ruleId) ?? 0) - (order.get(b.ruleId) ?? 0),
  );
}

interface FlatLink {
  link: LinkReport;
  index: number;
  isNested: boolean;
}

/** Every link, and the links inside it. `index` is the one of the outer link. */
const flatten = (link: LinkReport, index: number, isNested = false): FlatLink[] => [
  { link, index, isNested },
  ...link.nested.flatMap((inner) => flatten(inner, index, true)),
];

/** The part of the link that fits to the first fact of the condition that has one. */
function evidenceFor({ all = [], any = [] }: Condition, { analysis }: LinkReport) {
  for (const atom of [...all, ...any]) {
    const fact = atom.slice('fact:'.length) as UrlFact;
    const evidence = analysis.evidence[fact];
    if (evidence !== undefined) {
      return { evidence: fact.startsWith('brand.') ? brandName(evidence) : evidence };
    }
  }
  return {};
}

const describeLink = (when: Condition, { link, index, isNested }: FlatLink): FindingText => ({
  source: isNested ? 'nested-link' : 'link',
  linkIndex: index,
  ...evidenceFor(when, link),
});

/**
 * Turns the flags and facts of one code into a verdict.
 *
 * Score = points of the payload rules + points of the worst link + 5 for every other link that is
 * risky on its own (at most 10). 100 is the maximum. A link inside a link counts like any link.
 */
export function assessCode(code: AnalysedCode, ruleSet: RuleSet = RULES): Assessment {
  const payloadRules = matching(
    'payload',
    new Set<Atom>([`type:${code.type}`, ...code.flags.map((flag) => `flag:${flag}` as const)]),
    ruleSet,
  );
  const links = code.links
    .flatMap((link, index) => flatten(link, index))
    .map((flat) => {
      const present = new Set(flat.link.analysis.facts.map((fact) => `fact:${fact}` as const));
      return {
        flat,
        rules: matching('link', present, ruleSet),
        positives: ruleSet.positives.filter(({ when }) => matches(when, present)),
      };
    });

  const hasHigh = [payloadRules, ...links.map(({ rules }) => rules)].some((rules) =>
    rules.some(({ severity }) => severity === 'high'),
  );
  // A good sign never makes a real warning smaller.
  const isCancelled = (rule: Rule, positives: readonly PositiveRule[]) =>
    !hasHigh &&
    rule.severity === 'low' &&
    positives.some(({ cancels }) => cancels.includes(rule.id));
  const counted = links.map(({ flat, rules, positives }) => {
    const left = rules.filter((rule) => !isCancelled(rule, positives));
    return { flat, rules: left, points: pointsOf(left) };
  });

  const [worst = 0, ...others] = counted.map(({ points }) => points).sort((a, b) => b - a);
  const risky = others.filter((points) => points >= ruleSet.levels.caution).length;
  const extra = Math.min(MAX_EXTRA_POINTS, risky * EXTRA_POINTS);
  const score = Math.min(MAX_SCORE, pointsOf(payloadRules) + worst + extra);

  const findings = inOrder(
    [
      ...strongest(payloadRules).map((rule) => toFinding(rule, { source: 'payload' })),
      ...counted.flatMap(({ flat, rules }) =>
        strongest(rules).map((rule) => toFinding(rule, describeLink(rule.when, flat))),
      ),
    ],
    ruleSet,
  );

  // "Official website" next to a second link would also make that one look good.
  const outer = links.filter(({ flat }) => !flat.isNested);
  const [first] = outer;
  const positives =
    hasHigh || !first
      ? []
      : first.positives
          .filter((positive) => outer.every((link) => link.positives.includes(positive)))
          .map(({ id, when, title, detail }): Finding => ({
            ruleId: id,
            severity: 'info',
            points: 0,
            title,
            detail,
            ...describeLink(when, first.flat),
          }));

  const canBeSafe = (code.type === 'url' || code.type === 'text') && findings.length === 0;
  const allRules = [...payloadRules, ...counted.flatMap(({ rules }) => rules)];
  return {
    level: levelOf(score, allRules, canBeSafe ? 'safe' : 'info', ruleSet),
    score,
    findings,
    positives,
    headlineRuleId: findings[0]?.ruleId ?? null,
  };
}

/** The website of a code that is a link. Other codes do not open a website directly. */
function destination({ isLink, links }: AnalysedCode): string | null {
  const model = links[0]?.analysis.link;
  return isLink && model ? (model.registrableDomain ?? model.hostAscii) : null;
}

/** Looks at the codes of one photo together: where they are, and where they lead. */
export function scanFacts(codes: readonly AnalysedCode[]): ScanFact[] {
  const facts = new Set<ScanFact>();
  if (codes.length > 1) facts.add('scan.multiple-codes');
  for (const [i, one] of codes.entries()) {
    for (const two of codes.slice(i + 1)) {
      const from = destination(one);
      const to = destination(two);
      const isOther = from !== null && to !== null && from !== to;
      if (isOther) facts.add('scan.different-destinations');
      // The decoder can find one code twice. A sticker has another content.
      if (one.code.text === two.code.text) continue;
      if (areOverlapping(one.code.position, two.code.position)) {
        facts.add('scan.overlapping-codes');
        if (isOther) facts.add('scan.overlapping-destinations');
      }
    }
  }
  return [...facts];
}

/** The verdict about the whole photo: the worst code, or something about the codes together. */
export function assessScan(
  reports: readonly CodeReport[],
  ruleSet: RuleSet = RULES,
): ScanAssessment {
  const present = new Set(scanFacts(reports).map((fact) => `scan:${fact}` as const));
  const rules = matching('scan', present, ruleSet);
  const points = Math.min(MAX_SCORE, pointsOf(rules));
  const findings = inOrder(
    strongest(rules).map((rule) => toFinding(rule, { source: 'scan' })),
    ruleSet,
  );
  const lowest = findings.length > 0 ? 'info' : 'safe';
  return {
    level: highestLevel([
      ...reports.map(({ assessment }) => assessment.level),
      levelOf(points, rules, lowest, ruleSet),
    ]),
    score: Math.max(points, ...reports.map(({ assessment }) => assessment.score)),
    findings,
    headlineRuleId: findings[0]?.ruleId ?? null,
  };
}
