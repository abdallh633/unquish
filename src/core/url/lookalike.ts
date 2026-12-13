import brandList from '../../../data/brands.json' with { type: 'json' };
import { hostToUnicode } from './host.ts';
import type { LinkModel } from './model.ts';
import { isGovSuffix } from './services.ts';
import type { UrlFact } from './url-facts.ts';
import { fold, hasBaitWord, knownWords } from './words.ts';

export interface Brand {
  id: string;
  name: string;
  /** These domains and everything below them. */
  officialDomains: readonly string[];
  /** Words that stand only for this brand. */
  tokens: readonly string[];
  /** Brand words that are also normal words: 'apple'. They need a bait word next to them. */
  commonTokens: readonly string[];
  /** Other real names that are only a letter away. */
  notLookalikes: readonly string[];
}

export type BrandFact = Extract<UrlFact, `brand.${string}`>;

export interface BrandMatch {
  brand: string;
  fact: BrandFact;
  /** Where the name was found. The positions count from the start of this part. */
  part: 'registrable' | 'subdomain' | 'path';
  start: number;
  end: number;
}

export const BRANDS: readonly Brand[] = brandList;

/** Below this length, a token only counts as a whole label or as a part between hyphens. */
const MIN_JOINED = 5;
/** From this length on, a token counts anywhere in a label: 'mymicrosoftfiles'. */
const MIN_ANYWHERE = 7;

/** Number of typing mistakes (wrong, missing, extra or swapped letters), or `limit` + 1 if more. */
export function typingDistance(a: string, b: string, limit: number): number {
  if (Math.abs(a.length - b.length) > limit) return limit + 1;
  let beforeLast: number[] = [];
  let last = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      const same = a[i - 1] === b[j - 1];
      let cost = Math.min(
        (last[j] ?? 0) + 1,
        (row[j - 1] ?? 0) + 1,
        (last[j - 1] ?? 0) + (same ? 0 : 1),
      );
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        cost = Math.min(cost, (beforeLast[j - 2] ?? 0) + 1);
      }
      row.push(cost);
    }
    beforeLast = last;
    last = row;
  }
  return Math.min(last[b.length] ?? 0, limit + 1);
}

const allowedMistakes = (token: string) => (token.length >= 9 ? 2 : token.length >= 5 ? 1 : 0);

interface Found {
  fact: BrandFact;
  start: number;
  end: number;
  bait: boolean;
}

interface Part {
  text: string;
  start: number;
}

/** The pieces of a label between hyphens, with their positions. */
function partsOf(label: string): Part[] {
  let start = 0;
  return label.split('-').map((text) => {
    const part = { text, start };
    start += text.length + 1;
    return part;
  });
}

/** One token inside a longer part: 'maybanklogin'. */
function insidePart({ text, start }: Part, token: string, common: boolean): Found | null {
  if (token.length < MIN_JOINED) return null;
  const at = text.indexOf(token);
  if (at < 0) return null;
  const rest = [text.slice(0, at), text.slice(at + token.length)];
  const bait = rest.some(hasBaitWord);
  const onlyKnownWords = rest.every((piece) => knownWords(piece) !== null);
  if (common ? !(bait && onlyKnownWords) : !onlyKnownWords && token.length < MIN_ANYWHERE)
    return null;
  return { fact: 'brand.combosquat', start: start + at, end: start + at + token.length, bait };
}

function findToken(label: string, token: string, common: boolean, brand: Brand): Found | null {
  const whole = { start: 0, end: label.length };
  if (brand.notLookalikes.includes(label)) return null;
  if (label === token) return { fact: 'brand.other-ending', ...whole, bait: false };

  const parts = partsOf(label);
  const folded = fold(token);
  // 'linked-in'
  if (!common && parts.length > 1 && label.replaceAll('-', '') === token) {
    return { fact: 'brand.combosquat', ...whole, bait: false };
  }
  if (fold(label) === folded) return { fact: 'brand.homograph', ...whole, bait: false };

  for (const part of parts) {
    const bait = parts.some((other) => other !== part && hasBaitWord(other.text));
    const at = { start: part.start, end: part.start + part.text.length, bait };
    // A normal word such as 'apple' needs a bait word next to it.
    if (part.text === token && (!common || bait)) return { fact: 'brand.combosquat', ...at };
    if (part.text !== token && fold(part.text) === folded && (!common || bait)) {
      return { fact: 'brand.homograph', ...at };
    }
    const inside = insidePart(part, token, common);
    if (inside) return { ...inside, bait: inside.bait || bait };
    const limit = common ? 0 : allowedMistakes(token);
    if (
      limit > 0 &&
      !brand.notLookalikes.includes(part.text) &&
      typingDistance(part.text, token, limit) <= limit
    ) {
      return { fact: 'brand.typosquat', ...at };
    }
  }
  return null;
}

const tokensOf = (brand: Brand) => [
  ...brand.tokens.map((token) => ({ token, common: false })),
  ...brand.commonTokens.map((token) => ({ token, common: true })),
];

function inRegistrable(label: string, brand: Brand, hostHasBait: boolean): BrandMatch[] {
  for (const { token, common } of tokensOf(brand)) {
    const found = findToken(label, token, common, brand);
    if (!found) continue;
    const { fact, start, end, bait } = found;
    const match = { brand: brand.id, part: 'registrable', start, end } as const;
    const withBait = bait || (hostHasBait && fact !== 'brand.other-ending');
    return [
      { ...match, fact },
      ...(withBait ? [{ ...match, fact: 'brand.with-bait-word' } as const] : []),
    ];
  }
  return [];
}

type DomainIndex = ReadonlyMap<string, Brand>;

const indexes = new WeakMap<readonly Brand[], DomainIndex>();

/** Official domain → brand. Made once for each brand list. */
function domainIndex(brands: readonly Brand[]): DomainIndex {
  let index = indexes.get(brands);
  if (!index) {
    index = new Map(
      brands.flatMap((brand) => brand.officialDomains.map((domain) => [domain, brand] as const)),
    );
    indexes.set(brands, index);
  }
  return index;
}

/** Official domains have two or three labels: 'paypal.com', 'amazon.co.uk'. */
const DOMAIN_LABELS = [3, 2];

interface DomainHit {
  brand: Brand;
  start: number;
  end: number;
}

/**
 * Official domains as whole labels in a text, the first one for each brand. 'www.paypal.com.evil'
 * has one, 'mypaypal.com' does not. One pass, so that long texts stay fast.
 */
function findDomains(text: string, index: DomainIndex): Map<string, DomainHit> {
  const hits = new Map<string, DomainHit>();
  let start = 0;
  for (const word of text.toLowerCase().split(/[^\w.-]/)) {
    const labels = word.includes('.') ? word.split('.') : [];
    let at = start;
    for (const [i, label] of labels.entries()) {
      for (const count of DOMAIN_LABELS) {
        const domain = labels.slice(i, i + count).join('.');
        const brand = index.get(domain);
        if (brand && !hits.has(brand.id)) {
          hits.set(brand.id, { brand, start: at, end: at + domain.length });
        }
      }
      at += label.length + 1;
    }
    start += word.length + 1;
  }
  return hits;
}

function inSubdomain(
  subdomain: string,
  brand: Brand,
  hostHasBait: boolean,
  domain: DomainHit | undefined,
): BrandMatch | null {
  const at = (start: number, end: number): BrandMatch => ({
    brand: brand.id,
    fact: 'brand.in-subdomain',
    part: 'subdomain',
    start,
    end,
  });
  if (domain) return at(domain.start, domain.end);
  let start = 0;
  for (const label of subdomain.split('.')) {
    for (const part of partsOf(label)) {
      for (const { token, common } of tokensOf(brand)) {
        const matches = part.text === token || fold(part.text) === fold(token);
        if (matches && (!common || hostHasBait) && !brand.notLookalikes.includes(part.text)) {
          return at(start + part.start, start + part.start + part.text.length);
        }
      }
    }
    start += label.length + 1;
  }
  return null;
}

/** A browser writes the path in ASCII, so the positions also fit to the text in lower case. */
const inPath = (path: string, index: DomainIndex): BrandMatch[] =>
  Array.from(findDomains(path, index).values(), ({ brand, start, end }) => ({
    brand: brand.id,
    fact: 'brand.in-path',
    part: 'path',
    start,
    end,
  }));

/**
 * Compares the domain of a link with the brand list. On an official domain, the only result is
 * 'brand.official-domain'. Government endings are not for sale, so nothing is compared there.
 */
export function matchBrands(link: LinkModel, brands: readonly Brand[] = BRANDS): BrandMatch[] {
  const { hostAscii, registrableDomain, registrableDomainUnicode, publicSuffix } = link;
  const { subdomain, hostKind } = link;
  const index = domainIndex(brands);
  if (hostKind === 'ipv4' || hostKind === 'ipv6') {
    return inPath(link.path, index);
  }
  if (registrableDomain === null || registrableDomainUnicode === null || publicSuffix === null) {
    return [];
  }
  const label = registrableDomainUnicode.slice(0, -hostToUnicode(publicSuffix).length - 1);
  // The whole host, because 'amazon.com.be' is below 'com.be', which the list does not know.
  const labels = (hostAscii ?? '').replace(/\.$/, '').split('.');
  const official = DOMAIN_LABELS.map((count) => index.get(labels.slice(-count).join('.'))).find(
    (brand) => brand !== undefined,
  );
  if (official) {
    const end = label.length;
    const fact = 'brand.official-domain';
    return [{ brand: official.id, fact, part: 'registrable', start: 0, end }];
  }
  if (isGovSuffix(publicSuffix)) return [];

  const before = subdomain === null ? '' : hostToUnicode(subdomain);
  const hostHasBait = `${before}.${label}`.split(/[.-]/).some(hasBaitWord);
  const domains = findDomains(before, index);
  const inDomains = brands.flatMap((brand) => {
    const inDomain = inRegistrable(label, brand, hostHasBait);
    const inFront =
      before === '' ? null : inSubdomain(before, brand, hostHasBait, domains.get(brand.id));
    const bait =
      inFront && hostHasBait && inDomain.length === 0
        ? [{ ...inFront, fact: 'brand.with-bait-word' } as const]
        : [];
    return [...inDomain, ...(inFront ? [inFront] : []), ...bait];
  });
  return [...inDomains, ...inPath(link.path, index)];
}
