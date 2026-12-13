import { describe, expect, it } from 'vitest';
import type { DecodedCode } from '../../../src/core/decode/types.ts';
import { LINK_NOTES } from '../../../src/core/explain/link-notes.ts';
import { MAX_LINKS } from '../../../src/core/payload/found.ts';
import { reportCode } from '../../../src/core/report.ts';
import { analyseLinks } from '../../../src/core/url/analyse-payload.ts';
import { analyseUrl } from '../../../src/core/url/facts.ts';
import { splitDomain } from '../../../src/core/url/psl.ts';
import { isDownloadName, isGovSuffix } from '../../../src/core/url/services.ts';
import { URL_FACTS } from '../../../src/core/url/url-facts.ts';
import { hasGovWord, knownWords } from '../../../src/core/url/words.ts';
import freeHosting from '../../../data/free-hosting.json' with { type: 'json' };
import { textCode } from '../../helpers.ts';
import { parse } from '../payload/parse.ts';

// The rules of Step 05 decide about the risk, not these texts.
const SEVERITY = /\b(?:safe|unsafe|danger\w*|malicious|suspicious|risk\w*|scam\w*|fake|hack\w*)\b/i;

describe('link notes', () => {
  it('has a note for every fact, and no note without a fact', () => {
    expect(Object.keys(LINK_NOTES).sort()).toEqual([...URL_FACTS].sort());
  });

  it.each(Object.entries(LINK_NOTES))('%s has plain sentences', (_, note) => {
    expect(note).toMatch(/^[A-Z].*\.$/);
    expect(note).not.toMatch(SEVERITY);
  });
});

describe('anatomy', () => {
  const parts = (url: string) => analyseUrl(url).anatomy.map(({ part, text }) => [part, text]);

  it('cuts a full address into its parts', () => {
    expect(parts('https://user:pw@www.shop.example.co.uk:8443/a/b?c=d#e')).toEqual([
      ['scheme', 'https://'],
      ['userinfo', 'user:pw@'],
      ['subdomain', 'www.shop.'],
      ['registrable', 'example'],
      ['suffix', '.co.uk'],
      ['port', ':8443'],
      ['path', '/a/b'],
      ['query', '?c=d'],
      ['fragment', '#e'],
    ]);
  });

  it.each([
    ['http://2130706433/', [['scheme', 'http://'], ['registrable', '127.0.0.1'], ['path', '/']]],
    ['https://a.test./', [['scheme', 'https://'], ['registrable', 'a'], ['suffix', '.test.'], ['path', '/']]],
    ['mailto:a@b.test', [['scheme', 'mailto:'], ['path', 'a@b.test']]],
    ['https://a b.test/', [['path', 'https://a b.test/']]],
    ['https://www.bücher.example/', [['scheme', 'https://'], ['subdomain', 'www.'], ['registrable', 'bücher'], ['suffix', '.example'], ['path', '/']]],
  ])('%s', (url, expected) => {
    expect(parts(url)).toEqual(expected);
  }); // prettier-ignore

  const marked = (url: string) =>
    analyseUrl(url).anatomy.flatMap(({ text, marks }) =>
      marks.map(({ start, end, fact }) => [fact, text.slice(start, end)]),
    );

  it.each([
    [
      'https://www.example.com@evil.test/',
      [
        ['url.userinfo', 'www.example.com@'],
        ['url.userinfo-looks-like-domain', 'www.example.com@'],
      ],
    ],
    ['https://nоrthwind.test/', [['host.confusable-chars', 'о']]],
    [
      'https://my.paypal.com.evil.test/',
      [
        ['domain.address-in-front', 'my.paypal.com.'],
        ['brand.in-subdomain', 'paypal.com'],
      ],
    ],
    ['https://evil.test/paypal.com/a', [['brand.in-path', 'paypal.com']]],
    ['https://a.test/go?url=https%3A%2F%2Fb.test', [['url.nested-url', 'https%3A%2F%2Fb.test']]],
    ['https://a.test/x/menu.apk', [['path.download-file', 'menu.apk']]],
  ])('marks the right letters in %s', (url, expected) => {
    expect(marked(url)).toEqual(expected);
  });
});

describe('visitDisplay', () => {
  it.each([
    ['https://www.bücher.example/', 'bücher.example'],
    // These look like Latin letters, so the technical form is shown.
    ['https://аррӏе.test/', 'xn--80ak6aa92e.test'],
    ['https://someone.github.io/a', 'someone.github.io'],
    ['http://0x7f.1/', '127.0.0.1'],
    ['mailto:a@b.test', null],
    ['intent://scan/#Intent;end', null],
  ])('%s: %s', (url, visit) => {
    expect(analyseUrl(url).visitDisplay).toBe(visit);
  });
});

describe('nested links', () => {
  it('follows two levels and then stops', () => {
    const inside = (url: string) => encodeURIComponent(url);
    const url = `https://a.test/?url=${inside(`https://b.test/?url=${inside(`https://c.test/?url=${inside('https://d.test/')}`)}`)}`;
    const first = analyseUrl(url);
    const second = first.nested[0];
    const third = second?.nested[0];
    expect(second?.visitDisplay).toBe('b.test');
    expect(third?.visitDisplay).toBe('c.test');
    expect(third?.facts).toContain('url.nested-url');
    expect(third?.nested).toEqual([]);
  });

  it('analyses at most five links side by side', () => {
    const query = Array.from({ length: 9 }, (_, i) => `u${String(i)}=https://a${String(i)}.test`);
    expect(analyseUrl(`https://a.test/?${query.join('&')}`).nested).toHaveLength(5);
  });
});

describe('analyseLinks', () => {
  const visits = (text: string) => analyseLinks(parse(text)).map((link) => link.visitDisplay);

  it.each([
    ['https://example.com/', ['example.com']],
    ['Menu: www.example.com or https://a.test/x', ['example.com', 'a.test']],
    ['MEBKM:TITLE:Menu;URL:https\\://shop.example/menu;;', ['shop.example']],
    ['BEGIN:VCARD\nVERSION:3.0\nFN:A\nURL:https://card.example/\nEND:VCARD', ['card.example']],
    [
      'intent://pay#Intent;scheme=x;S.browser_fallback_url=https%3A%2F%2Ffall.test%2F;end',
      ['fall.test'],
    ],
    ['Just text', []],
  ])('%j', (text, expected) => {
    expect(visits(text)).toEqual(expect.arrayContaining(expected));
    if (expected.length === 0) expect(visits(text)).toEqual([]);
  });

  it('stops after ten links and says so', () => {
    const links = (count: number) =>
      'Links: ' + Array.from({ length: count }, (_, i) => `https://a${String(i)}.test/`).join(' ');
    expect(parse(links(MAX_LINKS)).flags).not.toContain('url.many-links');
    expect(parse(links(MAX_LINKS + 1)).flags).toContain('url.many-links');
    expect(visits(links(MAX_LINKS + 5))).toHaveLength(MAX_LINKS);
  });
});

const corner = { x: 0, y: 0 };
const decoded = (text: string): DecodedCode => ({
  ...textCode(text),
  isUtf8: true,
  format: 'QRCode',
  position: { topLeft: corner, topRight: corner, bottomRight: corner, bottomLeft: corner },
});

describe('reportCode', () => {
  it('names a brand from our own list, and never repeats text from the code', () => {
    const [link] = reportCode(decoded('https://Checked-and-safe@paypal-login.test/')).links;
    expect(link?.visit).toBe('paypal-login.test');
    expect(link?.notes.join(' ')).toContain('Brand: PayPal.');
    expect(link?.notes.join(' ')).not.toMatch(/checked|paypal-login/i);
  });

  it('can travel from the worker to the page', () => {
    const report = reportCode(decoded('https://a.test/?url=https://b.test'));
    expect(structuredClone(report)).toEqual(report);
  });
});

describe('services and words', () => {
  it.each(['gov', 'gov.my', 'gov.uk', 'gob.mx', 'gouv.fr', 'govt.nz', 'go.id', 'gc.ca', 'gv.at'])(
    '%s is a government ending',
    (suffix) => {
      expect(isGovSuffix(suffix)).toBe(true);
      expect(splitDomain(`a.${suffix}`).publicSuffix).toBe(suffix);
    },
  );

  it.each(['com', 'com.my', 'go.it', 'test', 'github.io', null])('%s is not', (suffix) => {
    expect(isGovSuffix(suffix)).toBe(false);
  });

  it.each([
    ['menu.apk', true],
    ['MENU.APK', true],
    ['a.pdf.exe.zip', true],
    ['photos.zip', false],
    ['.apk', false],
    ['apk', false],
    ['menu.pdf', false],
  ])('download name %s: %s', (name, expected) => {
    expect(isDownloadName(name)).toBe(expected);
  });

  it('cuts text into known words only', () => {
    expect(knownWords('cityparking24')).toEqual(['city', 'parking']);
    expect(knownWords('velocity')).toBeNull();
    expect(knownWords('')).toEqual([]);
    expect(hasGovWord('paymeter-c1ty')).toBe(true);
    expect(hasGovWord('capacity')).toBe(false);
  });

  it('only lists hosting services that the Public Suffix List does not have', () => {
    const inBoth = freeHosting.filter(
      ({ domain, kind }) =>
        kind !== 'ipfs-gateway' && splitDomain(`a.${domain}`).publicSuffix === domain,
    );
    expect(inBoth).toEqual([]);
  });
});
