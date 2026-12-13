/**
 * Finds letters that only look like Latin letters. Follows the Unicode report UTS #39. All functions
 * take one label (the text between two dots) in readable form, not 'xn--…'.
 */
import confusables from '../../../data/confusables.json' with { type: 'json' };

const LOOKS_LIKE = new Map(
  Object.entries(confusables.map).flatMap(([target, chars]) =>
    Array.from(chars, (char) => [char, target] as const),
  ),
);

const isAscii = (text: string) => /^[\0-\x7f]*$/.test(text);

/**
 * Two labels with the same skeleton look the same. A skeleton is only for comparing, never for
 * showing: 'm' becomes 'rn', because these two look alike.
 */
export function skeleton(label: string): string {
  let mapped = '';
  for (const char of label.toLowerCase().normalize('NFD')) mapped += LOOKS_LIKE.get(char) ?? char;
  return mapped.normalize('NFD');
}

export interface ConfusableChar {
  /** Position in the label. */
  index: number;
  char: string;
  looksLike: string;
}

/** Letters from outside ASCII that look like ASCII letters. */
export function confusableChars(label: string): ConfusableChar[] {
  const found: ConfusableChar[] = [];
  let index = 0;
  for (const char of label) {
    const looksLike = isAscii(char) ? undefined : LOOKS_LIKE.get(char);
    if (looksLike !== undefined) found.push({ index, char, looksLike });
    index += char.length;
  }
  return found;
}

/**
 * The scripts that Unicode recommends for names (UAX #31, table 5), and a few more that are in use.
 * A letter from any other script counts as 'Other'.
 */
const SCRIPTS: readonly (readonly [string, RegExp])[] = [
  ['Latin', /\p{scx=Latin}/u],
  ['Cyrillic', /\p{scx=Cyrillic}/u],
  ['Greek', /\p{scx=Greek}/u],
  ['Han', /\p{scx=Han}/u],
  ['Hiragana', /\p{scx=Hiragana}/u],
  ['Katakana', /\p{scx=Katakana}/u],
  ['Hangul', /\p{scx=Hangul}/u],
  ['Bopomofo', /\p{scx=Bopomofo}/u],
  ['Arabic', /\p{scx=Arabic}/u],
  ['Hebrew', /\p{scx=Hebrew}/u],
  ['Armenian', /\p{scx=Armenian}/u],
  ['Georgian', /\p{scx=Georgian}/u],
  ['Cherokee', /\p{scx=Cherokee}/u],
  ['Coptic', /\p{scx=Coptic}/u],
  ['Devanagari', /\p{scx=Devanagari}/u],
  ['Bengali', /\p{scx=Bengali}/u],
  ['Gurmukhi', /\p{scx=Gurmukhi}/u],
  ['Gujarati', /\p{scx=Gujarati}/u],
  ['Oriya', /\p{scx=Oriya}/u],
  ['Tamil', /\p{scx=Tamil}/u],
  ['Telugu', /\p{scx=Telugu}/u],
  ['Kannada', /\p{scx=Kannada}/u],
  ['Malayalam', /\p{scx=Malayalam}/u],
  ['Sinhala', /\p{scx=Sinhala}/u],
  ['Thai', /\p{scx=Thai}/u],
  ['Lao', /\p{scx=Lao}/u],
  ['Tibetan', /\p{scx=Tibetan}/u],
  ['Myanmar', /\p{scx=Myanmar}/u],
  ['Khmer', /\p{scx=Khmer}/u],
  ['Ethiopic', /\p{scx=Ethiopic}/u],
  ['Thaana', /\p{scx=Thaana}/u],
];

/** Digits, '-' and combining marks belong to every script. */
const ANY_SCRIPT = /[\p{scx=Common}\p{scx=Inherited}]/u;

/**
 * The scripts of one character, or null if it fits to every script. Japanese, Korean and Bopomofo
 * texts normally mix scripts, so UTS #39 adds a common name for each of them.
 */
function scriptsOfChar(char: string): Set<string> | null {
  if (/[a-z]/i.test(char)) return new Set(['Latin']);
  if (isAscii(char) || ANY_SCRIPT.test(char)) return null;
  const scripts = new Set(SCRIPTS.filter(([, regex]) => regex.test(char)).map(([name]) => name));
  if (scripts.size === 0) return new Set(['Other']);
  if (scripts.has('Han')) scripts.add('Japanese').add('Korean').add('Chinese');
  if (scripts.has('Hiragana') || scripts.has('Katakana')) scripts.add('Japanese');
  if (scripts.has('Hangul')) scripts.add('Korean');
  if (scripts.has('Bopomofo')) scripts.add('Chinese');
  return scripts;
}

/** Script sets of the label, without repeats. */
function scriptSets(label: string): Set<string>[] {
  return [...new Set(label)].map(scriptsOfChar).filter((set) => set !== null);
}

/** The scripts that all characters have in common. An empty result means a mix. */
function commonScripts(sets: readonly Set<string>[]): Set<string> {
  const [first, ...rest] = sets;
  return new Set([...(first ?? [])].filter((name) => rest.every((set) => set.has(name))));
}

/** The main script of each letter in the label, for tests and reports. */
export const scriptsOf = (label: string): string[] => [
  ...new Set(scriptSets(label).map((set) => [...set][0] ?? 'Other')),
];

/**
 * - ascii: only a–z, 0–9 and '-'
 * - single-script: all letters belong to one writing system (Japanese counts as one)
 * - highly-restrictive: Latin together with Chinese, Japanese or Korean. Normal in these countries
 * - mixed: everything else, for example Latin with Cyrillic
 */
export type RestrictionLevel = 'ascii' | 'single-script' | 'highly-restrictive' | 'mixed';

export function restrictionLevel(label: string): RestrictionLevel {
  if (isAscii(label)) return 'ascii';
  const sets = scriptSets(label);
  if (sets.length === 0 || commonScripts(sets).size > 0) return 'single-script';
  const withoutLatin = commonScripts(sets.filter((set) => !set.has('Latin')));
  const isEastAsian = ['Japanese', 'Korean', 'Chinese'].some((name) => withoutLatin.has(name));
  return isEastAsian ? 'highly-restrictive' : 'mixed';
}

/** A label fully in one other alphabet that looks like a Latin word: 'аррӏе' in Cyrillic letters. */
export function isWholeScriptConfusable(label: string): boolean {
  if (restrictionLevel(label) !== 'single-script' || /[a-z]/i.test(label)) return false;
  const lookalike = skeleton(label);
  return /^[a-z0-9-]+$/.test(lookalike) && /[a-z]/.test(lookalike);
}
