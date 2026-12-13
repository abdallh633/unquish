import { describe, expect, it } from 'vitest';
import {
  BRANDS,
  type Brand,
  matchBrands,
  typingDistance,
} from '../../../src/core/url/lookalike.ts';
import { parseLink } from '../../../src/core/url/model.ts';
import { splitDomain } from '../../../src/core/url/psl.ts';

/** Invented brands, so that these tests do not depend on the real list. */
const NORTHWIND: Brand = {
  id: 'northwind',
  name: 'Northwind Bank',
  officialDomains: ['northwindbank.example', 'northwind.example'],
  tokens: ['northwindbank', 'northwind'],
  commonTokens: [],
  notLookalikes: ['northwing'],
};
const MAPLE: Brand = {
  id: 'maple',
  name: 'Maple',
  officialDomains: ['maple.example'],
  tokens: [],
  commonTokens: ['maple'],
  notLookalikes: [],
};
const NWX: Brand = {
  id: 'nwx',
  name: 'NWX Parcel',
  officialDomains: ['nwx.example'],
  tokens: ['nwx'],
  commonTokens: [],
  notLookalikes: [],
};
const match = (url: string) => matchBrands(parseLink(url), [NORTHWIND, MAPLE, NWX]);
const facts = (url: string) => match(url).map(({ brand, fact }) => `${brand}:${fact.slice(6)}`);

describe('matchBrands', () => {
  it.each([
    ['northwindbank.example', ['northwind:official-domain']],
    ['login.northwind.example', ['northwind:official-domain']],
    // Other alphabets, digits, accents and pairs of letters.
    ['nоrthwind.test', ['northwind:homograph']],
    ['n0rthw1nd.test', ['northwind:homograph']],
    ['nörthwind.test', ['northwind:homograph']],
    ['northvvind.test', ['northwind:homograph']],
    ['secure-n0rthwind.test', ['northwind:homograph', 'northwind:with-bait-word']],
    // Typing mistakes: one or two in a name of nine letters.
    ['nortwind.test', ['northwind:typosquat']],
    ['nrothwind.test', ['northwind:typosquat']],
    ['nothwnd.test', ['northwind:typosquat']],
    ['northwind-refund.test', ['northwind:combosquat', 'northwind:with-bait-word']],
    ['northwindlogin24.test', ['northwind:combosquat', 'northwind:with-bait-word']],
    ['oldnorthwindfiles.test', ['northwind:combosquat']],
    ['north-wind.test', ['northwind:combosquat']],
    ['northwind.test', ['northwind:other-ending']],
    ['northwind.example.refund.test', ['northwind:in-subdomain', 'northwind:with-bait-word']],
    ['northwind.blue.test', ['northwind:in-subdomain']],
    ['blue.test/northwind.example/a', ['northwind:in-path']],
    ['203.0.113.7/northwind.example', ['northwind:in-path']],
    ['northwind.github.io', ['northwind:other-ending']],
    // A short name counts as a whole label or between hyphens.
    ['nwx.test', ['nwx:other-ending']],
    ['nwx-paket.test', ['nwx:combosquat']],
    // A name that is also a normal word needs a bait word.
    ['maple-login.test', ['maple:combosquat', 'maple:with-bait-word']],
    ['mapleaccount.test', ['maple:combosquat', 'maple:with-bait-word']],
  ])('%s: %j', (url, expected) => {
    expect(facts(`https://${url}`)).toEqual(expected);
  });

  it.each([
    'northwing.test',
    'westwind.test',
    'maple-syrup.test',
    'maplewood.test',
    'ample.test',
    'maple.recipes.test',
    'anwx.test',
    'nwxy.test',
    'nwy.test',
    'example.test',
    'northwind.gov.my',
    'blue.test/mynorthwind.example',
    'localhost',
  ])('%s: nothing', (url) => {
    expect(facts(`https://${url}`)).toEqual([]);
  });

  it('gives the position of the name', () => {
    expect(match('https://my-n0rthwind.test/')[0]).toMatchObject({
      part: 'registrable',
      start: 3,
      end: 12,
    });
    expect(match('https://a.northwind.example.evil.test/')[0]).toMatchObject({
      part: 'subdomain',
      start: 2,
      end: 19,
    });
  });
});

describe('typingDistance', () => {
  it.each([
    ['abcde', 'abcde', 0],
    ['abcde', 'abde', 1],
    ['abcde', 'abxcde', 1],
    ['abcde', 'abdce', 1],
    ['abcde', 'axcdy', 2],
    ['abcde', 'vwxyz', 3],
    ['abcde', 'a', 3],
  ])('%s and %s: %i', (a, b, distance) => {
    expect(typingDistance(a, b, 2)).toBe(distance);
  });
});

describe('the real brand list', () => {
  it.each(BRANDS.map((brand) => [brand.id, brand] as const))(
    '%s: every official domain is a registrable domain and is recognised',
    (id, brand) => {
      for (const domain of brand.officialDomains) {
        // The list does not know 'com.be', but Amazon has its own site below it.
        const registrable = domain === 'amazon.com.be' ? 'com.be' : domain;
        expect(splitDomain(domain).registrableDomain).toBe(registrable);
        expect(splitDomain(domain).isListed).toBe(true);
        const matches = matchBrands(parseLink(`https://www.${domain}/login`));
        expect(matches.map(({ brand: found, fact }) => [found, fact])).toEqual([
          [id, 'brand.official-domain'],
        ]);
      }
    },
  );

  it('has no domain and no token twice', () => {
    const domains = BRANDS.flatMap(({ officialDomains }) => officialDomains);
    const tokens = BRANDS.flatMap(({ tokens: own, commonTokens }) => [...own, ...commonTokens]);
    expect(new Set(domains).size).toBe(domains.length);
    expect(new Set(tokens).size).toBe(tokens.length);
  });

  it('no brand looks like another brand', () => {
    for (const { id, tokens } of BRANDS) {
      for (const token of tokens) {
        const others = matchBrands(parseLink(`https://${token}.test/`)).filter(
          ({ brand }) => brand !== id,
        );
        expect(others, token).toEqual([]);
      }
    }
  });
});
