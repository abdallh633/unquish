import type { Atom } from './atoms.ts';

/** How worried a person should be. 'safe' is shown as "No warning signs". */
export type SeverityLevel = 'safe' | 'info' | 'caution' | 'danger';

export type RuleSeverity = 'info' | 'low' | 'medium' | 'high';

/** At least one of `all` and `any` is there. */
export interface Condition {
  all?: readonly Atom[];
  any?: readonly Atom[];
  none?: readonly Atom[];
}

export interface Rule {
  id: string;
  /** 'payload': the code as a whole. 'link': one link in it. 'scan': all codes in one photo. */
  scope: 'payload' | 'link' | 'scan';
  when: Condition;
  points: number;
  severity: RuleSeverity;
  /** The level is never lower than this when the rule matches. */
  minLevel?: 'caution' | 'danger';
  /** Rules about the same trick. Only the strongest one counts and is shown. */
  group?: string;
  title: string;
  detail: string;
}

/** A good sign about a link. */
export interface PositiveRule {
  id: string;
  when: Condition;
  /** Rules of severity 'low' that mean nothing on such a link. */
  cancels: readonly string[];
  title: string;
  detail: string;
}

export interface RuleSet {
  version: number;
  /** From this score on, the level is at least 'caution' or 'danger'. */
  levels: { caution: number; danger: number };
  rules: readonly Rule[];
  positives: readonly PositiveRule[];
  /** Flags and facts without a rule, and why. */
  ignored: readonly { id: Atom; reason: string }[];
}

export interface Finding {
  ruleId: string;
  severity: RuleSeverity;
  points: number;
  title: string;
  detail: string;
  source: 'payload' | 'link' | 'nested-link' | 'scan';
  /** Which link of the code, counted from 0. For a link inside a link: the outer one. */
  linkIndex?: number;
  /**
   * The part of the code that shows it. Attacker-controlled, so only for visibleText(). For rules
   * about a brand it is the name of the brand from our own list.
   */
  evidence?: string;
}

/** The verdict about one code. */
export interface Assessment {
  level: SeverityLevel;
  /** 0 to 100. */
  score: number;
  /** The most important first, and at most one for each rule. */
  findings: Finding[];
  positives: Finding[];
  headlineRuleId: string | null;
}

/** The verdict about all codes in one photo. */
export interface ScanAssessment {
  /** The highest level of the codes and of `findings`. */
  level: SeverityLevel;
  score: number;
  /** Only about the codes together. The findings of each code are in its own Assessment. */
  findings: Finding[];
  headlineRuleId: string | null;
}
