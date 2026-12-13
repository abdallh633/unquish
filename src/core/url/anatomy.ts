import { confusableChars } from './confusable.ts';
import { hostToUnicode } from './host.ts';
import type { BrandMatch } from './lookalike.ts';
import type { LinkModel } from './model.ts';
import type { UrlFact } from './url-facts.ts';

export type AnatomyPart =
  | 'scheme'
  | 'userinfo'
  | 'subdomain'
  | 'registrable'
  | 'suffix'
  | 'port'
  | 'path'
  | 'query'
  | 'fragment';

export interface AnatomyMark {
  /** Positions in `text` of the segment. */
  start: number;
  end: number;
  fact: UrlFact;
}

export interface AnatomySegment {
  part: AnatomyPart;
  /** With its separators, so that all texts together are the whole address. */
  text: string;
  marks: AnatomyMark[];
}

/**
 * Cuts a link into the parts for the "URL anatomy" view. The host is in readable letters, so that
 * the view can mark single letters. All texts together are the address that the browser opens.
 */
export function buildAnatomy(
  link: LinkModel,
  facts: ReadonlySet<UrlFact>,
  brands: readonly BrandMatch[],
  nested: readonly string[],
): AnatomySegment[] {
  const segments: AnatomySegment[] = [];
  const add = (part: AnatomyPart, text: string, marks: AnatomyMark[] = []) => {
    if (text !== '') segments.push({ part, text, marks });
  };
  /** Marks the whole text with each fact that was found. */
  const whole = (text: string, ...candidates: UrlFact[]): AnatomyMark[] =>
    candidates
      .filter((fact) => facts.has(fact))
      .map((fact) => ({ start: 0, end: text.length, fact }));
  const brandMarks = (part: BrandMatch['part']): AnatomyMark[] =>
    brands
      .filter((match) => match.part === part && match.fact !== 'brand.with-bait-word')
      .map(({ start, end, fact }) => ({ start, end, fact }));
  const letterMarks = (text: string): AnatomyMark[] =>
    facts.has('host.confusable-chars') || facts.has('host.whole-script-confusable')
      ? confusableChars(text).map(({ index, char }) => ({
          start: index,
          end: index + char.length,
          fact: facts.has('host.confusable-chars')
            ? 'host.confusable-chars'
            : 'host.whole-script-confusable',
        }))
      : [];

  if (link.href === null) {
    add('path', link.input);
    return segments;
  }
  if (link.hostAscii === null || link.hostUnicode === null) {
    const scheme = `${link.scheme ?? ''}:`;
    add('scheme', scheme);
    add('path', link.href.slice(scheme.length));
    return segments;
  }

  const scheme = `${link.scheme ?? ''}://`;
  add('scheme', scheme, whole(scheme, 'url.http'));
  const userinfo =
    link.username === '' && link.password === ''
      ? ''
      : `${link.username}${link.password === '' ? '' : `:${link.password}`}@`;
  add(
    'userinfo',
    userinfo,
    whole(userinfo, 'url.userinfo', 'url.userinfo-looks-like-domain', 'url.password-in-url'),
  );

  const host = link.hostUnicode;
  if (link.registrableDomain === null || link.publicSuffix === null) {
    add('registrable', host, [
      ...whole(host, 'host.ipv4', 'host.ipv6', 'host.ip-obfuscated', 'host.private-network'),
      ...letterMarks(host),
    ]);
  } else {
    // A dot at the end of the host stays with the suffix.
    const dot = host.endsWith('.') ? '.' : '';
    const suffix = `.${hostToUnicode(link.publicSuffix)}${dot}`;
    const name = hostToUnicode(link.registrableDomain).slice(0, dot.length - suffix.length);
    const before = host.slice(0, host.length - name.length - suffix.length);
    add('subdomain', before, [
      ...whole(before, 'domain.deep-subdomain', 'domain.address-in-front'),
      ...brandMarks('subdomain'),
      ...letterMarks(before),
    ]);
    add('registrable', name, [
      ...whole(name, 'domain.many-hyphens', 'domain.gov-words-not-gov'),
      ...brandMarks('registrable'),
      ...letterMarks(name),
    ]);
    add('suffix', suffix, whole(suffix, 'domain.private-suffix', 'host.trailing-dot'));
  }

  const port = link.port === '' ? '' : `:${link.port}`;
  add('port', port, whole(port, 'url.non-default-port'));
  const withNested = (text: string): AnatomyMark[] =>
    nested.flatMap((written) => {
      const start = text.indexOf(written);
      return start < 0
        ? []
        : [{ start, end: start + written.length, fact: 'url.nested-url' as const }];
    });
  const fileStart = link.path.lastIndexOf('/') + 1;
  add('path', link.path, [
    ...brandMarks('path'),
    ...withNested(link.path),
    ...whole(link.path, 'path.download-file')
      .filter(() => link.path.length > fileStart)
      .map((mark) => ({ ...mark, start: fileStart })),
  ]);
  add('query', link.query, withNested(link.query));
  add('fragment', link.fragment, withNested(link.fragment));
  return segments;
}
