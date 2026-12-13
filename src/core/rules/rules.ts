import rules from '../../../data/rules.json' with { type: 'json' };
import type { RuleSet } from './types.ts';

// tests/unit/rules/rules.test.ts checks the file against its schema, with all names.
export const RULES = rules as unknown as RuleSet;
