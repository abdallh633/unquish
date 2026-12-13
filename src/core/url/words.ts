import baitWords from '../../../data/bait-words.json' with { type: 'json' };
import govWords from '../../../data/gov-words.json' with { type: 'json' };
import { skeleton } from './confusable.ts';

const BAIT = new Set(baitWords);
const GOV = new Set(govWords);
const ALL = new Set([...BAIT, ...GOV]);
const LONGEST = Math.max(...Array.from(ALL, (word) => word.length));

/**
 * Cuts a text into known words: 'cityparking' → city, parking. Null if something is left over, so
 * 'velocity' does not count as 'city'. Digits between words are allowed: 'login24'.
 */
export function knownWords(text: string): string[] | null {
  if (text.length > 63) return null;
  const best: (string[] | null)[] = [[]];
  for (let end = 1; end <= text.length; end++) {
    const digits = /\d/.test(text.charAt(end - 1)) ? (best[end - 1] ?? null) : null;
    let found = digits;
    for (let start = Math.max(0, end - LONGEST); start < end && !found; start++) {
      const word = text.slice(start, end);
      const before = best[start];
      if (before && ALL.has(word)) found = [...before, word];
    }
    best.push(found);
  }
  return best[text.length] ?? null;
}

export const hasBaitWord = (text: string) =>
  knownWords(text)?.some((word) => BAIT.has(word)) ?? false;

/** Digits that are used in place of letters. The skeleton already turns 0 into o and 1 into l. */
const LEET: Record<string, string> = { '3': 'e', '4': 'a', '5': 's', '7': 't' };

/**
 * A form for comparing only. Two names that a person could mix up have the same form: other
 * alphabets, accents, digits for letters, 'rn' for 'm', 'vv' for 'w', 'cl' for 'd', 'l' for 'i'.
 */
export const fold = (text: string) =>
  skeleton(text)
    .replace(/\p{M}/gu, '')
    .replace(/[3457]/g, (digit) => LEET[digit] ?? digit)
    .replaceAll('rn', 'm')
    .replaceAll('vv', 'w')
    .replaceAll('cl', 'd')
    .replaceAll('l', 'i');

const GOV_FOLDED = new Set(Array.from(GOV, fold));

/** City or government words in a label: 'paymeter-c1ty', 'cityparking'. */
export const hasGovWord = (label: string) =>
  label
    .split('-')
    .some(
      (part) =>
        GOV_FOLDED.has(fold(part)) || (knownWords(part)?.some((word) => GOV.has(word)) ?? false),
    );
