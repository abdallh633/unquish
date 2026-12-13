import { isCommonTld, isKnownTld } from './tlds.ts';

export interface FoundLink {
  /** As written. A link without a scheme stays without one: 'www.example.com/menu'. */
  link: string;
  hasScheme: boolean;
}

const SEPARATORS = new Set(' \t\r\n\v\f<>"\'`{}|\\^()[],;   ');
const TRAILING = new Set('.!?:*_~…,;');

function withoutTrailing(word: string): string {
  let end = word.length;
  while (end > 0 && TRAILING.has(word.charAt(end - 1))) end--;
  return word.slice(0, end);
}

/** The end of a web address that starts at `start`. Brackets are allowed inside an address. */
function endOfLink(text: string, start: number): number {
  let end = start;
  let open = 0;
  for (; end < text.length; end++) {
    const char = text.charAt(end);
    if (char === '(') open++;
    else if (char === ')') {
      if (open === 0) break;
      open--;
    } else if (SEPARATORS.has(char) && !'[],;'.includes(char)) break;
  }
  // Punctuation at the end belongs to the sentence, not to the address.
  while (end > start && TRAILING.has(text.charAt(end - 1))) end--;
  return end;
}

const LABEL = /^[\p{L}\p{N}_](?:[\p{L}\p{N}_-]{0,61}[\p{L}\p{N}_])?$/u;

/** True for 'www.example.com', 'example.com' and 'example.de/menu', but not for 'e.g.' or 'a.py'. */
function looksLikeAddress(word: string): boolean {
  const slash = word.search(/[/?#]/);
  const authority = slash < 0 ? word : word.slice(0, slash);
  if (authority.includes('@')) return false;
  const host = authority.replace(/:\d{1,5}$/, '');
  if (host.length > 253) return false;
  const labels = host.toLowerCase().split('.');
  const tld = labels.at(-1) ?? '';
  if (labels.length < 2 || !labels.every((label) => LABEL.test(label))) return false;
  if (labels[0] === 'www' && labels.length > 2) return isKnownTld(tld);
  // Without a path, only common endings: many file names end like a country code ('read.me').
  return slash >= 0 ? isKnownTld(tld) : isCommonTld(tld);
}

/** Finds web addresses in a text, in order. Runs in linear time. */
export function findLinks(text: string): FoundLink[] {
  const found: FoundLink[] = [];
  const lower = text.toLowerCase();
  // Some letters change length in lower case. The positions below would then be wrong.
  const search = lower.length === text.length ? lower : text;
  let at = 0;
  while (at < text.length) {
    if (SEPARATORS.has(text.charAt(at))) {
      at++;
      continue;
    }
    let wordEnd = at;
    while (wordEnd < text.length && !SEPARATORS.has(text.charAt(wordEnd))) wordEnd++;
    const word = search.slice(at, wordEnd);
    const offset = word.search(/https?:\/\//);
    if (offset >= 0) {
      const start = at + offset;
      const end = endOfLink(text, start);
      const link = text.slice(start, end);
      if (!/^https?:\/*$/i.test(link)) found.push({ link, hasScheme: true });
      at = Math.max(end, start + 8);
      continue;
    }
    // Checked before the end is searched, so that a text like '.,.,.,' does not take long.
    if (!looksLikeAddress(withoutTrailing(word))) {
      at = wordEnd;
      continue;
    }
    const link = text.slice(at, endOfLink(text, at));
    found.push({ link, hasScheme: false });
    at = Math.max(wordEnd, at + link.length);
  }
  return found;
}
