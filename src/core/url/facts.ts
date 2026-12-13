import { percentDecode } from '../text/percent.ts';
import { isKnownTld } from '../text/tlds.ts';
import { type AnatomySegment, buildAnatomy } from './anatomy.ts';
import { confusableChars, isWholeScriptConfusable, restrictionLevel } from './confusable.ts';
import { decodeLabel, hostToUnicode } from './host.ts';
import { type Brand, BRANDS, type BrandMatch, matchBrands } from './lookalike.ts';
import { type LinkModel, parseLink } from './model.ts';
import { findNested, rawPairs } from './nested.ts';
import { splitDomain } from './psl.ts';
import { isDownloadName, isGovSuffix, serviceFacts } from './services.ts';
import { URL_FACTS, type UrlFact } from './url-facts.ts';
import { hasGovWord } from './words.ts';

export interface UrlAnalysis {
  link: LinkModel;
  /** In the order of url-facts.ts. */
  facts: UrlFact[];
  /** Short data for a fact: the id of a brand, or the part of the link that shows the fact. */
  evidence: Partial<Record<UrlFact, string>>;
  brands: BrandMatch[];
  /** For "You would actually visit: …". Null if no browser would open a website. */
  visitDisplay: string | null;
  anatomy: AnatomySegment[];
  /** Links inside this link, down to two levels. */
  nested: UrlAnalysis[];
}

const MAX_DEPTH = 2;
const MAX_NESTED = 5;

/** The limits behind the facts. They are written in url-facts.ts and in the Step 04 report too. */
const LIMITS = {
  deepSubdomain: 4,
  longLabel: 30,
  manyHyphens: 3,
  veryLong: 200,
  manyEncoded: 30,
  encodedPlain: 4,
  longValue: 100,
};

const PRIVATE_IPV4 =
  /^(?:0|10|127)\.|^169\.254\.|^192\.168\.|^172\.(?:1[6-9]|2\d|3[01])\.|^100\.(?:6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./;

/** '[::ffff:7f00:1]' is an IPv4 address in IPv6 form. */
function mappedIpv4(host: string): string | null {
  const match = /^\[::ffff:([\da-f]{1,4}):([\da-f]{1,4})\]$/.exec(host);
  if (!match) return null;
  const numbers = match.slice(1).map((part) => parseInt(part, 16));
  return numbers.flatMap((number) => [number >> 8, number & 255]).join('.');
}

function isPrivateHost({ hostAscii, hostKind }: LinkModel): boolean {
  const host = (hostAscii ?? '').replace(/\.$/, '');
  if (hostKind === 'ipv4') return PRIVATE_IPV4.test(host);
  if (hostKind === 'ipv6') {
    return (
      host === '[::1]' ||
      host === '[::]' ||
      /^\[(?:f[cd]|fe[89ab])/.test(host) ||
      PRIVATE_IPV4.test(mappedIpv4(host) ?? '')
    );
  }
  return /(?:^|\.)(?:localhost|local|internal|home\.arpa)$/.test(host);
}

/** The host before and after the cleaning by the browser. Capital letters do not count. */
function isRewritten({ hostWritten, hostAscii, hostUnicode }: LinkModel): boolean {
  const written = percentDecode(hostWritten ?? '').toLowerCase();
  return written !== hostAscii && written !== hostUnicode;
}

function hostFacts(link: LinkModel, add: (fact: UrlFact, evidence?: string) => void): void {
  const { hostAscii, hostKind, hostWritten } = link;
  if (hostAscii === null || hostKind === null || hostKind === 'opaque') return;
  if (hostWritten?.includes('%')) add('url.encoded-host', hostWritten);
  if (isPrivateHost(link)) add('host.private-network', hostAscii);
  if (hostKind === 'ipv6') add('host.ipv6', hostAscii);
  if (hostKind === 'ipv4') {
    add('host.ipv4', hostAscii);
    if (hostWritten !== hostAscii) add('host.ip-obfuscated', hostWritten ?? '');
  }
  if (hostKind !== 'domain') return;

  if (isRewritten(link)) add('host.fullwidth-or-normalised', hostWritten ?? '');
  if (hostAscii.endsWith('.')) add('host.trailing-dot');
  // Like browsers: under '.рф' everybody expects Cyrillic, so 'оса.рф' imitates nothing.
  const latinEnding = !/\.xn--[^.]+\.?$/.test(hostAscii);
  for (const ascii of hostAscii.split('.')) {
    const { text, valid } = decodeLabel(ascii);
    if (ascii.startsWith('xn--')) add('host.punycode', ascii);
    if (!valid) {
      add('host.punycode-invalid', ascii);
      continue;
    }
    const wholeScript = latinEnding && isWholeScriptConfusable(text);
    if (restrictionLevel(text) === 'mixed') add('host.mixed-script', text);
    if (wholeScript) add('host.whole-script-confusable', text);
    // Honest words in other alphabets have such letters too. They only count next to Latin letters.
    const chars = confusableChars(text);
    if (chars.length > 0 && (wholeScript || /[a-z]/.test(text))) {
      add('host.confusable-chars', chars.map(({ char }) => char).join(' '));
    }
  }
}

/** Endings that people know well. 'x.net.example.com' and others are normal names of departments. */
const KNOWN_ENDING = /^(?:com|org|gov|(?:com?|org|net|go[vb]?|gouv|edu|ac)\.[a-z]{2})$/;

/** A whole address in front of the real domain: 'police.gov.my' in 'police.gov.my.pay.test'. */
function addressInFront(subdomain: string): string | null {
  const labels = subdomain.split('.');
  for (let count = labels.length; count >= 2; count--) {
    const address = labels.slice(0, count).join('.');
    const { registrableDomain, publicSuffix, isListed } = splitDomain(address);
    if (
      isListed &&
      KNOWN_ENDING.test(publicSuffix ?? '') &&
      registrableDomain !== null &&
      // 'www.com.example.test' is not the website 'www.com'.
      !registrableDomain.startsWith('www.')
    ) {
      return address;
    }
  }
  return null;
}

function domainFacts(link: LinkModel, add: (fact: UrlFact, evidence?: string) => void): void {
  const { hostAscii, hostKind, registrableDomain, publicSuffix, subdomain } = link;
  if (hostAscii === null || hostKind !== 'domain') return;
  if (link.isPrivateSuffix) add('domain.private-suffix', publicSuffix ?? '');
  if (registrableDomain === null || publicSuffix === null) {
    add('domain.no-registrable');
    return;
  }
  const label = hostToUnicode(registrableDomain.slice(0, -publicSuffix.length - 1));
  if ((subdomain?.split('.').length ?? 0) >= LIMITS.deepSubdomain) {
    add('domain.deep-subdomain', subdomain ?? '');
  }
  const inFront = subdomain === null ? null : addressInFront(subdomain);
  if (inFront !== null) add('domain.address-in-front', inFront);
  const long = hostAscii.split('.').find((part) => part.length > LIMITS.longLabel);
  if (long !== undefined) add('domain.long-label', long);
  // 'xn--' has two hyphens of its own, so the readable form is counted.
  if (label.split('-').length > LIMITS.manyHyphens) add('domain.many-hyphens', label);
  if (/[a-z][013457][a-z]/.test(label)) add('domain.digits-in-letters', label);
  if (!isGovSuffix(publicSuffix) && hasGovWord(label)) add('domain.gov-words-not-gov', label);
}

function encodingFacts(link: LinkModel, add: (fact: UrlFact, evidence?: string) => void): void {
  const href = link.href ?? '';
  if (href.length > LIMITS.veryLong) add('url.very-long', String(href.length));
  const after = `${link.path}${link.query}${link.fragment}`;
  const count = (pattern: RegExp) => Array.from(after.matchAll(pattern)).length;
  const encoded = count(/%[\da-f]{2}/gi);
  // %30–%39, %41–%5A and %61–%7A are plain letters and digits. Normal websites never encode these.
  // It only hides words.
  const plain = count(/%(?:3\d|[46][1-9a-f]|[57][\da])/gi);
  if (encoded >= LIMITS.manyEncoded || plain >= LIMITS.encodedPlain) {
    add('url.heavy-encoding', String(encoded));
  }
  if (/%25[\da-f]{2}/i.test(after)) add('url.double-encoding');
  if (/%(?:2f|5c|40|3a)/i.test(link.path)) add('url.encoded-separator');
  if (/[^\0-\x7f]/.test(percentDecode(after))) add('url.unicode-in-path');
}

function queryFacts(link: LinkModel, add: (fact: UrlFact, evidence?: string) => void): void {
  const values = [...rawPairs(link.query), ...rawPairs(link.fragment)].map(({ value }) =>
    percentDecode(value),
  );
  const personal = values.find(
    (value) =>
      (value.length >= LIMITS.longValue && !/^https?:/i.test(value)) ||
      // At most 320 characters, like a real address. This also keeps the check fast.
      (value.length <= 320 && /^[^\s@/]+@[^\s@/]+\.[^\s@/.]+$/.test(value)),
  );
  if (personal !== undefined) add('url.data-in-query', personal);
  const name = percentDecode(link.path.slice(link.path.lastIndexOf('/') + 1));
  const file = [name, ...values].find((value) => value.length <= 255 && isDownloadName(value));
  if (file !== undefined) add('path.download-file', file);
}

/**
 * The name to show in "You would actually visit: …". If letters only look like Latin letters, the
 * 'xn--…' form is shown, like browsers do. Otherwise 'аррӏе.com' would look like the real site.
 */
function visitOf(link: LinkModel, facts: ReadonlySet<UrlFact>): string | null {
  if (link.hostKind === null || link.hostKind === 'opaque') return null;
  const isTricky =
    facts.has('host.mixed-script') ||
    facts.has('host.confusable-chars') ||
    facts.has('host.whole-script-confusable');
  return isTricky
    ? (link.registrableDomain ?? link.hostAscii)
    : (link.registrableDomainUnicode ?? link.hostUnicode);
}

function analyse(input: string, depth: number, brandList: readonly Brand[]): UrlAnalysis {
  const link = parseLink(input);
  const facts = new Set<UrlFact>();
  const evidence: Partial<Record<UrlFact, string>> = {};
  /** Keeps the first evidence, because that is the part that comes first in the link. */
  const add = (fact: UrlFact, data = '') => {
    if (!facts.has(fact) && data !== '') evidence[fact] = data;
    facts.add(fact);
  };

  const isWeb = link.hostWritten !== null;
  if (link.href === null) add('url.not-openable');
  if (link.scheme === 'http' && link.href !== null) add('url.http');
  if (link.port !== '' && isWeb) add('url.non-default-port', link.port);
  if (link.hostAscii !== null && link.username !== '') {
    const name = percentDecode(link.username);
    const host = /^[^/\\?#\s:@]+/.exec(name)?.[0] ?? '';
    add('url.userinfo', name);
    const ending = host.slice(host.lastIndexOf('.') + 1).toLowerCase();
    if (host.includes('.') && isKnownTld(ending)) add('url.userinfo-looks-like-domain', host);
  }
  if (link.hostAscii !== null && link.password !== '') add('url.password-in-url');

  hostFacts(link, add);
  domainFacts(link, add);
  let brands: BrandMatch[] = [];
  let nestedLinks: { link: string; written: string }[] = [];
  if (isWeb && link.href !== null) {
    encodingFacts(link, add);
    queryFacts(link, add);
    for (const fact of serviceFacts(link)) add(fact, link.hostAscii ?? '');
    brands = matchBrands(link, brandList);
    for (const { fact, brand } of brands) add(fact, brand);
    nestedLinks = findNested(link).slice(0, MAX_NESTED);
    if (nestedLinks[0]) add('url.nested-url', nestedLinks[0].link);
  }

  const written = nestedLinks.map((nested) => nested.written);
  return {
    link,
    facts: URL_FACTS.filter((fact) => facts.has(fact)),
    evidence,
    brands,
    visitDisplay: visitOf(link, facts),
    anatomy: buildAnatomy(link, facts, brands, written),
    nested:
      depth >= MAX_DEPTH
        ? []
        : nestedLinks.map((nested) => analyse(nested.link, depth + 1, brandList)),
  };
}

/**
 * Finds out where a link really goes and what is unusual about it. Works offline: the link is never
 * opened, and no name is looked up. Never throws.
 */
export function analyseUrl(input: string, brands: readonly Brand[] = BRANDS): UrlAnalysis {
  return analyse(input, 0, brands);
}
