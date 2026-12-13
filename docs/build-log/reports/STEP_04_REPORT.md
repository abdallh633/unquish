# Step 04 Report — URL & domain analysis

> Written by Claude Code at the end of the step. The user gives this file to the planning assistant to get the next step.

## 0. Your manual steps (for Mohamed — do these first)

1. **Try it** (PowerShell, in `C:\Users\abdal\Documents\unquish`):
   ```powershell
   npm run build
   npm run preview
   ```
   Open `http://localhost:4173/` and test:
   - codes from posters, menus, parcels and parking signs: does "You would actually visit" show the right site?
   - your own test codes, made on your PC, for example `https://www.example.com@northwind-bank.test/login` and `https://northwind-bank.com.secure-login.test`

   Write down honest links that get strange notes. These are the most useful for Step 05.
2. **Look at the pictures** in `docs\screenshots\step-04\`.
3. **Commit and push**:
   ```powershell
   git add -A
   git status
   git commit -m "feat: step 04 URL and domain analysis (PSL, homographs, look-alikes, link facts)"
   git push
   ```
   Then open GitHub → **Actions** and wait for green. A new workflow, "PSL freshness", also appears. It runs every Monday. You can also start it by hand.
4. Still open from Step 01: reserve `unquish` on Cloudflare Pages. Step 07 needs it.

## 1. Status
- Overall: ✅ Complete (parts a, b, c, d, e)
- Date: 2026-12-13
- Step 03 was committed and pushed first. CI was green. Step 04 is not pushed yet, so CI has not run on it.

## 2. What was built
- For every link in a code, Unquish finds the site that would really open, 45 neutral facts, and links inside links. It works offline. No link is opened and no name is looked up.
- It finds letters from other alphabets, names that look like one of 47 known brands, `@` tricks, hidden IP addresses, short links, QR services with a changeable target, and city words without a government ending.
- The page shows "You would actually visit: **domain**" and one plain sentence for each fact. It now also shows `whatHappens` and `notes` from Step 03.
- The analysis runs in the decoder worker. The first page load has 13 kB of JavaScript instead of 74 kB.

## 3. Files created or changed
| File | What it does |
|------|--------------|
| `src/core/url/model.ts`, `psl.ts`, `host.ts` | `parseLink()`, Public Suffix List, `xn--` labels |
| `src/core/url/confusable.ts` | Skeleton, scripts, restriction level (UTS #39) |
| `src/core/url/lookalike.ts`, `words.ts` | `matchBrands()`; bait words and city words |
| `src/core/url/services.ts`, `nested.ts`, `anatomy.ts` | Services and downloads; links inside links; parts and marks |
| `src/core/url/facts.ts`, `url-facts.ts`, `analyse-payload.ts` | `analyseUrl()`, all facts, `analyseLinks()` |
| `src/core/report.ts`, `src/core/explain/link-notes.ts` | `reportCode()` for the worker; one note for each fact |
| `src/core/text/tlds.ts` | Uses the Public Suffix List |
| `src/worker/*`, `src/ui/{decoder-client,scanner,result-view}.ts`, `src/styles/scanner.css` | Analysis in the worker, link boxes on the page |
| `data/*.json` + schemas, `data/LICENSES/Unicode.txt` | 9 new tables |
| `tools/unicode/build-confusables.mjs`, `tools/psl/check.mjs` | `npm run confusables` (`-- --check`), `npm run psl:check` |
| `.github/workflows/psl-freshness.yml`, `ci.yml` | Weekly check; CI also checks the confusables table |
| `vite.config.ts` | The bundler copied 69 kB of domain names three times. Now once |
| `tests/unit/url/*`, `tests/fuzz/url.fuzz.test.ts`, `tests/fixtures/urls.json`, `tests/e2e/links.spec.ts` | Tests |
| `tools/fixtures/payloads.py`, `tests/fixtures/qr/*` | 10 new test images (85 in total) |
| `CLAUDE.md`, `docs/DESIGN.md` §9 | The two rules from the step file |

## 4. Acceptance criteria
- [x] 1. `git status` was clean at the start: Step 03 committed and pushed, CI green.
- [x] 2. Public Suffix List from `tldts`, ICANN and private part. `tlds.ts` uses it. The weekly workflow exists, but has not run yet.
- [x] 3. `parseLink` gives the same result as `new URL` (29 special inputs, and fuzz tests). `xn--` names are decoded for display.
- [x] 4. Confusables table from Unicode 18.0.0 with a fixed checksum, `--check`, and the licence file.
- [x] 5. Mixed alphabets and look-alike letters are found. Honest names in German, Polish, Russian, Greek, Arabic, Hebrew, Thai, Hindi, Japanese and Korean are not flagged as mixed.
- [x] 6. All facts are in `url-facts.ts`, each with a note (test).
- [x] 7. 47 brands with sources and checked domains. An official domain gives only `brand.official-domain`. The list of honest names passes.
- [x] 8. Every table has a schema, a test, a source and a date. No invented lists.
- [x] 9. 182 URLs in the corpus (120 were asked). Fuzz and slow-input tests pass.
- [x] 10. The analysis is not in the first load: 6.2 kB gzip (limit 30 kB).
- [x] 11. No request to any analysed address (guard, and a check in 10 tests). Nothing to click.
- [x] 12. Both rules are in `CLAUDE.md` and `DESIGN.md`.
- [x] 13. New test images are repeatable. PROGRESS updated. 12 screenshots.
- [x] 14. This report.
- [x] 15. Step 05 was not started.

## 5. Test results
- Unit + fuzz: 1,348 passed, 0 failed, 1 skipped (only makes sense in a browser with Trusted Types)
- E2E: 73 passed, 0 failed (Chromium). One of them is the Step 01 test that must fail.
- Fuzz by hand with 20,000 tries per test: passed
- Typecheck, lint, format, build: OK. `npm audit`: 0 vulnerabilities. Test images, confusables and `psl:check`: OK (list is 0 days behind).
- Slowest link analysis for 8,192 characters: under 5 ms on the development PC (limit 50 ms)

| File | Size | gzip |
|---|---|---|
| Home page JavaScript (2 files) | 13.3 kB | 6.2 kB |
| Decoder worker with parsers, analysis and lists (loads with the first photo) | 290 kB | 102 kB |
| Decoder wasm (not changed) | 959 kB | 419 kB |

**Check with real names:** I ran the analysis once over the 20,000 most popular domains of the Tranco list (only the names, nothing was opened, not part of the repo). Results after the fixes: `brand.typosquat` 2 (both imitate Google), `brand.homograph` 0, `brand.combosquat` 35, `brand.other-ending` 32, `brand.with-bait-word` 8. Most of the last three belong to the brands themselves, for example `media-amazon.com` or `google-analytics.com`. This check also found several honest cloud services (such as `pcloud.com`) that looked like "icloud". That is fixed.

## 6. Deviations from the plan
1. **New fact `brand.other-ending`:** the name is exactly a brand, but the ending is not on our list (`amazon.lu`). The plan had no fact for this. It is often an honest country site, so it must not count like `brand.homograph`.
2. **`commonTokens` and `notLookalikes` in `brands.json`:** `apple`, `steam`, `chase`, `ups` and others are normal words. They only count as the whole name or next to a bait word. `notLookalikes` has honest names that are one letter away, such as `goggle` and `republicbank`.
3. **No `domain.abused-tld`.** Interisle publishes such rankings, but we could not read the table itself. Most sites with these endings are honest anyway.
4. **Headline changed:** "This code opens example.com." is now "This code opens a website." The host came from the code, and the new rule does not allow that.
5. **`url.many-links` is a payload flag** (in `flags.ts`), because it is about the whole code.
6. **`visitDisplay` shows `xn--…`** if letters only look like Latin letters. Otherwise it would show `аррӏе.com`, which looks real. The anatomy always uses readable letters, because it has to mark single letters.
7. **`url.encoded-separator` only looks at the path.** In a query, `%2F` and `%3A` are normal.
8. **`url.heavy-encoding`:** 30 or more `%XX`, or 4 or more that stand for plain letters or digits. Honest links never code plain letters.
9. **`url.data-in-query`:** an email address, or a value with 100 or more characters.
10. **Government endings are never compared with brands,** because nobody can buy them.
11. **Shorteners:** the list comes from MISP (CC0). The larger list by PeterDaveHello has the licence CC-BY-SA, which is not allowed here.
12. A host with more than 254 characters or with `..` can never exist. It counts as `domain.no-registrable`.

## 7. Important decisions and details for the next step

### Signatures and final types
```ts
// src/core/url/
parseLink(input: string): LinkModel
splitDomain(host: string): SplitDomain
decodeLabel(label: string): { text: string; valid: boolean }
hostToUnicode(host: string): string
skeleton(label: string): string
confusableChars(label: string): { index: number; char: string; looksLike: string }[]
restrictionLevel(label: string): 'ascii' | 'single-script' | 'highly-restrictive' | 'mixed'
isWholeScriptConfusable(label: string): boolean
matchBrands(link: LinkModel, brands?: readonly Brand[]): BrandMatch[]
isGovSuffix(suffix: string | null): boolean
analyseUrl(input: string, brands?: readonly Brand[]): UrlAnalysis   // never throws
analyseLinks(payload: ParsedPayload): UrlAnalysis[]                 // at most 10

// src/core/report.ts: this is what the worker sends to the page
reportCode(code: DecodedCode): CodeReport
interface CodeReport { code: DecodedCode; explanation: Explanation; isLink: boolean; links: LinkReport[] }
interface LinkReport { link: string; visit: string | null; notes: string[]; analysis: UrlAnalysis; nested: LinkReport[] }

export type HostKind = 'domain' | 'ipv4' | 'ipv6' | 'opaque';
export interface LinkModel {
  /** As written in the code. */
  input: string;
  /** What a browser would open, or null if it cannot open it. */
  href: string | null;
  /** Lower case, without ':'. */
  scheme: string | null;
  /** The part before '@'. Browsers do not use it to choose the site. */
  username: string;
  password: string;
  /** The host as it is written in the code, before the browser cleans it. Only for web links. */
  hostWritten: string | null;
  /** The host that the browser uses: 'xn--…' for other alphabets, and normal IPv4 numbers. */
  hostAscii: string | null;
  /** For display. An 'xn--' label that is broken stays as it is. */
  hostUnicode: string | null;
  hostKind: HostKind | null;
  /** Empty if it is the normal port of the scheme. */
  port: string;
  path: string;
  /** With '?' or '#' at the start, or empty. */
  query: string;
  fragment: string;
  publicSuffix: string | null;
  /** The suffix belongs to a hosting company ('github.io', 'pages.dev'). */
  isPrivateSuffix: boolean;
  registrableDomain: string | null;
  registrableDomainUnicode: string | null;
  subdomain: string | null;
  /** The link had no scheme, so we added 'https://'. */
  schemeAdded: boolean;
}

export interface BrandMatch {
  brand: string;
  fact: BrandFact;
  /** Where the name was found. The positions count from the start of this part. */
  part: 'registrable' | 'subdomain' | 'path';
  start: number;
  end: number;
}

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
```

### All facts (45)

| Fact | Meaning |
|---|---|
| `url.not-openable` | No browser can open it. |
| `url.http` | Plain http, without encryption. |
| `url.non-default-port` | A port other than the normal one of the scheme. |
| `url.userinfo` | Has a user name in front of the host. |
| `url.userinfo-looks-like-domain` | That name looks like a web address: https://bank.example@evil.test |
| `url.password-in-url` | Has a password in front of the host. |
| `host.ipv4` | Numbers instead of a name. |
| `host.ipv6` | Numbers instead of a name. |
| `host.ip-obfuscated` | An IPv4 address in an unusual form: decimal, octal, hex or short. |
| `host.private-network` | Leads to this device or the local network. |
| `host.punycode` | Has letters outside a–z, or an 'xn--' label. |
| `host.punycode-invalid` | An 'xn--' label that cannot be decoded. |
| `host.mixed-script` | One label mixes alphabets (UTS #39, "mixed"). |
| `host.whole-script-confusable` | One label is fully in another alphabet and looks like Latin letters. |
| `host.confusable-chars` | Single letters that look like other letters, next to Latin letters. |
| `host.fullwidth-or-normalised` | Written with other characters than the browser will use. |
| `host.trailing-dot` | Ends with a dot. |
| `domain.no-registrable` | A name without a normal domain, such as 'localhost' or 'com'. |
| `domain.private-suffix` | Below an ending where a company gives names to anyone (PSL, private part). |
| `domain.deep-subdomain` | Four or more labels in front of the registrable domain. |
| `domain.long-label` | A label with more than 30 characters. |
| `domain.many-hyphens` | Three or more hyphens in the registrable domain. |
| `domain.digits-in-letters` | A digit that can stand for a letter, between letters: 'c1ty'. |
| `domain.gov-words-not-gov` | City or government words, but not a government ending. |
| `url.very-long` | More than 200 characters. |
| `url.encoded-host` | %XX in the host. |
| `url.heavy-encoding` | 30 or more %XX, or 4 or more %XX that stand for plain letters or digits. |
| `url.double-encoding` | %25XX: encoded twice. |
| `url.encoded-separator` | %2F, %5C, %40 or %3A in the path. |
| `url.unicode-in-path` | Characters outside ASCII after the host. |
| `service.shortener` | A link shortener. |
| `service.dynamic-qr` | A QR code service. The owner can change the target later. |
| `service.free-hosting` | A site builder, form builder, file share or tunnel. |
| `service.ipfs-gateway` | Shows files from the IPFS network. |
| `url.nested-url` | Contains another web address. |
| `url.data-in-query` | Carries an email address, or a value of 100 or more characters. |
| `path.download-file` | Ends like a program, an app or a settings file. |
| `brand.official-domain` | On our list of official domains. A good sign. |
| `brand.homograph` | Looks like a brand name, with other characters: 'rnaybank', 'paypa1'. |
| `brand.typosquat` | One or two letters away from a brand name. |
| `brand.combosquat` | A brand name with other words around it. |
| `brand.with-bait-word` | A brand name together with a word like 'login' or 'refund'. |
| `brand.other-ending` | Exactly a brand name, but the ending is not on our list. |
| `brand.in-subdomain` | A brand name in front of the domain of somebody else. |
| `brand.in-path` | The address of a brand after the host of somebody else. |

Also new in `flags.ts`: `url.many-links` (more than 10 links, only the first 10 are analysed).

### For Step 05: which facts also happen on honest links
- **Good sign:** only `brand.official-domain`. But it does **not** count if `service.free-hosting` is there too: anyone can make a form on `docs.google.com`.
- **Very common on honest links, so almost no points:** `url.very-long`, `url.unicode-in-path`, `url.data-in-query`, `url.nested-url` (login pages), `service.shortener`, `service.dynamic-qr` (most printed codes), `domain.private-suffix`, `service.free-hosting`, `host.punycode`, `brand.other-ending`.
- **Sometimes honest:** `url.http`, `url.non-default-port`, `host.ipv4` and `host.private-network` (routers, printers), `domain.no-registrable`, `domain.digits-in-letters` (`unity3d.com`, `w3schools.com`), `domain.many-hyphens`, `domain.long-label`, `domain.deep-subdomain`, `domain.gov-words-not-gov` (many real cities use `.com` or `.org`; also `government.nl`, `gov.hu`), `brand.combosquat` and `brand.with-bait-word` (extra domains of the brand itself), `brand.in-subdomain` (partners), `host.confusable-chars` (the Turkish `ı`), `path.download-file`, `url.encoded-separator`, `url.heavy-encoding` (long words in other alphabets).
- **Rare on honest links:** `url.userinfo-looks-like-domain`, `url.password-in-url`, `host.ip-obfuscated`, `host.mixed-script`, `host.whole-script-confusable`, `brand.homograph`, `brand.typosquat`, `brand.in-path`, `url.encoded-host`, `url.double-encoding`, `host.punycode-invalid`, `host.fullwidth-or-normalised`.
- Some facts come together. `host.mixed-script` almost always comes with `host.punycode` and `host.confusable-chars`. Do not add up the points for the same trick.
- Look at the facts of `nested` links too.

### For Step 06
- Marks in `anatomy` count from the start of each segment. All texts together are the address that the browser opens, with a readable host.
- `evidence` can hold text from the code. Show it only with `visibleText()`. For brand facts it is the id of the brand.
- `notes` only have our own words and brand names from our own list.

### Differences from Chromium (source: `docs/idn.md` in the Chromium code)
- Same idea: Chromium also uses the "Highly Restrictive" profile of UTS #39, and shows `xn--…` if it is not met.
- Chromium decides only **how to show** a name. We report facts, and show `xn--…` only for look-alike letters.
- Chromium allows Cyrillic look-alike words under endings with many Cyrillic names (`.ru`, `.ua`). We report `host.whole-script-confusable` for every ending.
- Chromium compares with a long list of top domains. We compare with 47 brands, but also find typing mistakes and extra words.
- Chromium also checks mixed number systems, some special character patterns and a list of characters that are not allowed. We do not.

### Sources of the data
All sources, dates and licences are in `data/README.md`. In short: Unicode 18.0.0 (confusables), MISP warning lists (shorteners, CC0), help pages of the QR services, IPFS public gateway checker. Written by hand: hosting services, file endings, government endings, city words, bait words.

**Brands:** Check Point reports Q2 and Q3 2026, Guardio 2026, Cloudflare "50 most impersonated brands" (2023-03-13), and a hand-made choice for Malaysia and for delivery, toll, parking and tax. Each of the 352 official domains was checked with the company name in the certificate, Wikidata, or a page of the company.

**Left out because it could not be checked:** Ledger (the whole brand), `ezpassnj.com`, `ezpassmd.com`, `rhbnow.com`, `aexp.com`. Also left out: Claude (a normal first name), ING and Meta (too short or a normal word), and Xfinity (not checked).

## 8. Known issues / TODO
- Only generated codes were tested, in Chromium on Windows. No real posters yet.
- A missing official domain is not a bad domain, but the note can sound like it. The text says that it can be a page for another country.
- `amazon.com.be` is recognised as official, but "You would actually visit" shows `com.be`, because the Public Suffix List does not know that ending.
- For `docs.google.com` the page shows `google.com`. The note about shared pages is below it.
- The brand list needs an update from time to time. There is no automatic check for it.
- `npm run psl:check` compares release dates. `tldts` does not say which date its list has.
- The licences of the Unicode data and of the shipped packages must be shown on the website. This is for Step 07 or 10.

## 9. Current project tree
```
unquish/
├─ .github/workflows/  ci.yml  psl-freshness.yml
├─ data/  bait-words  brands  confusables  download-extensions  free-hosting  gov-suffixes  gov-words
│         iban-lengths  iso4217  mcc  redirect-services  schemes  shorteners   (.json + .schema.json)
│         LICENSES/Unicode.txt  README.md
├─ src/
│  ├─ core/
│  │  ├─ report.ts
│  │  ├─ decode/  explain/ (+ link-notes)  payload/  text/
│  │  ├─ url/     model  psl  host  confusable  lookalike  words  services  nested  anatomy
│  │  │           facts  url-facts  analyse-payload  punycode.d.ts
│  │  └─ rules/   (README only)
│  └─ ui/ styles/ worker/ main.ts shell.ts styleguide.ts
├─ tests/
│  ├─ e2e/      … + links
│  ├─ fixtures/ qr/  urls.json
│  ├─ fuzz/     decode  payload  url
│  └─ unit/     … + url/{analysis,confusable,corpus,lookalike,model}
├─ tools/  fixtures/  psl/  unicode/  screenshots.spec.ts
└─ docs/   screenshots/step-04/  build-log/
```

## 10. Versions
| Package | Version | Licence | Shipped to visitors |
|---|---|---|---|
| tldts (with tldts-core) | 7.6.8 | MIT. The Public Suffix List inside is MPL-2.0 | yes |
| punycode | 2.3.1 | MIT | yes |

**Please check:** the rules in `CLAUDE.md` allow MPL-2.0 only for tools that are not shipped. `tldts` is MIT and the step file asked for it, but the list inside it comes from a file under MPL-2.0. MPL-2.0 allows this if we say where the source is. I suggest a note on the licence page and one sentence in `CLAUDE.md`.

All other versions are the same as in Step 03.

## 11. Suggested commit message
`feat: step 04 URL and domain analysis (PSL, homographs, look-alikes, link facts)`
