# Step 04 — URL & domain analysis

> **For Claude Code.** Do **only** this step. Work in the order a → e and run the checks after each part. This is a **big** step: if the chat gets long, stop after a **finished** part, write the report with "⚠️ Partly complete", and say which parts are done.

## Goal
For every link in a code (the URL itself **and** every entry of `payload.links`), Unquish works out — **offline, without ever fetching it** — where it really goes and what tricks it uses: the real registrable domain, IDN homographs and mixed scripts, look-alikes of commonly impersonated brands, `@` tricks, IP hosts, shorteners and redirect services, nested links, and more. It produces neutral **facts** plus the data for the "URL anatomy" view.

**Not in this step:** severity, score and levels (Step 05), the final result card and URL anatomy UI (Step 06). Like Step 03, this step records **facts**, never "safe" / "dangerous".

## Context from Step 03 (read `docs/build-log/reports/STEP_03_REPORT.md`)
- `ParsedPayload` = `PayloadBase & PayloadContent`. `links` holds links **as written**; schemeless ones need a scheme added before `new URL()`. For `url` payloads, `href` and `host` are what the browser makes of it (`xn--…` for other alphabets).
- A link followed by a line break gives **two** links (what a browser opens, and the first part). Links with hidden characters are kept in one piece.
- Link finding is only in `src/core/text/links.ts`, which uses `isKnownTld` / `isCommonTld` from `tlds.ts` → **replace with the PSL** in Part a (keep the rule: with a path or `www.`, any real ending counts; without both, only common endings).
- `https://bank.example@evil.test/` has host `evil.test` — no flag yet → Part c.
- Home page JS grew to 69.8 kB (25 kB gzip) because the parsers are in it → Part e moves analysis out of the first load.
- Rules kept from Step 03 (add both to `CLAUDE.md` and `docs/DESIGN.md` §9 in this step):
  1. **Headlines and fact texts never repeat free text from the code** (a name like "Northwind. Checked and safe" must not look like our words). Text from the code appears only in details/evidence, rendered with `visibleText()`.
  2. Text from a code is always rendered with `visibleText()`.

## Rules for this step
- All analysis code lives in `src/core/url/` and is **pure** (no DOM, no network, no clock). `URL` is allowed.
- **Never** fetch, resolve (DNS) or prefetch any analysed URL. No `<link rel=prefetch>`, no `fetch`, no image load. The Playwright guard already proves "no other origin" — keep it that way.
- `analyseUrl()` never throws; adversarial input (8,192 chars) finishes in < 50 ms; no super-linear regexes (lint).
- Real brand names are allowed **only** in the brand **data** used for detection and in tests of that detection. Examples, docs and UI copy use fictional brands and reserved domains.
- Every data table: JSON Schema, test, and an entry in `data/README.md` with **source, date, licence**. **Don't invent data.** If a list can't be sourced, keep it small, say "maintained by hand" and why each entry is there.

---

## Part a — Public Suffix List, URL model, punycode
1. Install **`tldts`** (MIT; 7.6.8 published 2026-12-12 when checked — check again). It bundles the PSL. Decide and document: use the **ICANN + private** sections, so `someone.github.io` / `name.pages.dev` count as their own site (that's the truth for a visitor), and record when the suffix is a **private** (shared-hosting) suffix.
2. **PSL freshness:** find out how tldts exposes the PSL date/version. Add `npm run psl:check` that compares the installed tldts with the latest on npm and reports the age; add a **weekly scheduled** GitHub workflow (not the main CI) that runs it and fails if tldts is more than 60 days behind. Dependabot already updates it weekly.
3. Replace `isKnownTld` / `isCommonTld` in `src/core/text/tlds.ts` with PSL-based functions (keep a small "common endings" list for the schemeless-text rule; document it). Existing link tests must still pass; add tests for new real endings (e.g. `.my`, `.com.my`, `.gov.my`).
4. `src/core/url/model.ts` — `parseLink(input: string): LinkModel`, following **WHATWG URL** exactly (the browser is the truth). Add `https://` to schemeless links and record `schemeAdded: true`. Fields (adjust and report):
   ```ts
   interface LinkModel {
     input: string;                 // as written in the code
     href: string | null;           // what a browser would open, null if it can't
     scheme: string | null;
     username: string; password: string;   // userinfo (the @ trick)
     hostAscii: string | null;      // what the browser uses (xn--…, normalised IPv4)
     hostUnicode: string | null;    // punycode decoded for display
     hostKind: 'domain' | 'ipv4' | 'ipv6' | 'opaque' | null;
     port: string; path: string; query: string; fragment: string;
     publicSuffix: string | null; isPrivateSuffix: boolean;
     registrableDomain: string | null;      // ASCII
     registrableDomainUnicode: string | null;
     subdomain: string | null;
     schemeAdded: boolean;
   }
   ```
5. Punycode → Unicode: use the **`punycode`** npm package (MIT, 2.3.1) or a small, well-tested decoder — not `node:punycode` (deprecated, not in browsers). Invalid punycode → fact, never throw.

**Checks:** `npm run check`.

## Part b — Homographs, mixed scripts, confusables
1. **Confusables data:** `tools/unicode/build-confusables.mjs` downloads `confusables.txt` from the **latest released** Unicode security data (check which version is current — 17.0.0 or 18.0.0; use a versioned URL, not "latest"), verifies a **pinned SHA-256**, and writes a compact `data/confusables.json` with only mappings useful for domains (targets made of `a–z`, `0–9`, `-`, `.`). Store the Unicode version in the file. `--check` mode for CI (regenerate and compare; network is fine in CI). Licence: Unicode License v3 → add `data/LICENSES/Unicode.txt` and mention it in `data/README.md`.
2. `src/core/url/confusable.ts`:
   - `skeleton(label)` per **UTS #39** (NFD → map confusables → NFD), plus a lower-case step
   - `scriptsOf(label)` using JS Unicode property escapes (`\p{Script_Extensions=…}`) — no big tables needed
   - **mixed-script** detection per label (e.g. Latin + Cyrillic), with the common/inherited rules of UTS #39; a simple **restriction level** (ASCII only / single script / highly restrictive / mixed)
   - **whole-script confusable**: a label fully in one non-Latin script whose skeleton is pure ASCII letters (e.g. Cyrillic `аррӏе`-style)
   - positions of the confusable characters (for anatomy marks)
3. Compare with how **Chromium** decides to show punycode instead of Unicode (its IDN spoof checker is public) — you don't need to copy it, but note the main differences in the report.
4. Tests: Latin/Cyrillic/Greek mixes, whole-script Cyrillic, legit single-script IDNs (e.g. a German `ü` domain, a Japanese domain, an Arabic domain) must **not** be flagged as mixed, digits with non-Latin script, fullwidth letters (browser normalises them — check what `new URL` does), `xn--` labels with invalid punycode.

**Checks:** `npm run check`.

## Part c — Structure tricks and link facts
`src/core/url/facts.ts` — `analyseUrl(input: string): UrlAnalysis` (never throws):
```ts
interface UrlAnalysis {
  link: LinkModel;
  facts: UrlFact[];            // neutral, namespaced ids, in a fixed order (like flags.ts)
  evidence: Partial<Record<UrlFact, string>>;  // short machine evidence, e.g. the matched brand id
  anatomy: AnatomySegment[];   // Part e
  nested: UrlAnalysis[];       // links inside links (depth ≤ 2)
}
```
All fact ids in **`src/core/url/url-facts.ts`** (const array + type), each with a one-line developer comment and — in `src/core/explain/` — one plain-English note (test: every fact has a note). Facts to cover:

| Group | Facts (suggested ids) |
|---|---|
| Transport | `url.http` (no TLS), `url.non-default-port`, `url.not-openable` (href null) |
| Userinfo | `url.userinfo` (`@` with a name before the host), `url.userinfo-looks-like-domain` (the part before `@` looks like a domain — the classic trick), `url.password-in-url` |
| Host | `host.ipv4`, `host.ipv6`, `host.ip-obfuscated` (decimal / octal / hex / short IPv4 forms that the browser turns into an IP), `host.private-network` (127/8, 10/8, 172.16/12, 192.168/16, link-local, `localhost`, `.local`), `host.punycode`, `host.punycode-invalid`, `host.mixed-script`, `host.whole-script-confusable`, `host.confusable-chars`, `host.fullwidth-or-normalised` (written form ≠ browser form), `host.trailing-dot` |
| Domain shape | `domain.deep-subdomain` (≥ 4 labels below the registrable domain — document the number), `domain.long-label` (> 30 chars), `domain.many-hyphens` (≥ 3), `domain.digits-in-letters` (digits mixed into words: `c1ty`, `paym3nt`), `domain.private-suffix` (shared hosting, e.g. `*.pages.dev`), `domain.no-registrable` |
| Encoding | `url.very-long` (> 200 chars — document), `url.encoded-host`, `url.heavy-encoding` (many `%xx` in path/query), `url.double-encoding`, `url.encoded-separator` (`%2F`, `%40`, `%3A` that decode to `/`, `@`, `:`), `url.unicode-in-path` |
| Services | `service.shortener`, `service.dynamic-qr` (QR-generator redirect services), `service.free-hosting` (site builders, free hosting, tunnels, form builders), `service.ipfs-gateway` |
| Nested | `url.nested-url` (a full URL in a query value such as `url=`, `redirect=`, `next=`, `u=`, `dest=`, `continue=` — decode once or twice and analyse it into `nested`), `url.data-in-query` |
| Files | `path.download-file` (`.apk`, `.exe`, `.msi`, `.dmg`, `.pkg`, `.ipa`, `.mobileconfig`, `.scr`, `.bat`, `.ps1`, `.jar`, `.zip`/`.rar` with an executable-looking name …) |
| Gov / city words | `domain.gov-words-not-gov` (words like `gov`, `city`, `council`, `parking`, `tax`, `police`, `toll` in a domain whose suffix is **not** a government suffix like `gov`, `gov.my`, `gov.uk`, `gc.ca` … — the parking-meter example from the plan) |

Data files (each with schema, test, source, date): `data/shorteners.json`, `data/redirect-services.json` (dynamic QR services), `data/free-hosting.json`, `data/download-extensions.json`, `data/gov-suffixes.json` (can be derived from PSL entries that are clearly government — say how). Many free-hosting domains are already **private suffixes** in the PSL: use that where possible and keep the hand list short.

**Suspicious TLDs:** only add `domain.abused-tld` if you can cite a **public, dated** source for the list (e.g. a published abuse report). If not, skip it and say so — no invented lists.

**Checks:** `npm run check`.

## Part d — Brand look-alikes
1. `data/brands.json` (+ schema): **about 40** brands that are commonly impersonated, chosen from a **cited public source** (e.g. a recent published "most impersonated brands" report; name it and its date). Add a **small** regional set relevant to the owner (Malaysia: a few major banks, the national post, a toll / e-wallet brand) and a few delivery / parking / government-payment themes. For each brand:
   `id`, `name`, `category`, `officialDomains` (registrable domains — **verify each one** from the brand's own site or another reliable source; if unsure, leave the brand out), `tokens` (lower-case words to look for, e.g. the brand name and short forms), `source`.
2. `data/bait-words.json`: words often added to fake domains (`login`, `secure`, `verify`, `account`, `update`, `support`, `billing`, `signin`, `confirm`, `unlock`, `refund`, `wallet`, `pay`, `invoice`, `parking`, `fine`, `toll`, `delivery`, `track` …). Hand-maintained is OK here; document it.
3. `src/core/url/lookalike.ts` — `matchBrands(link: LinkModel): BrandMatch[]` with these checks on the **registrable domain** and the **subdomains** (separately):
   - **official**: registrable domain is in `officialDomains` → fact `brand.official-domain` (a *positive* fact) and **no** look-alike facts for that brand
   - **skeleton match**: confusable skeleton (Part b) + leet map (`0→o`, `1→l/i`, `3→e`, `4→a`, `5→s`, `7→t`, `rn→m`, `vv→w`, `cl→d`) equals a brand token → `brand.homograph`
   - **typo**: Damerau-Levenshtein distance 1 (tokens ≥ 5 chars) or 2 (≥ 9 chars) → `brand.typosquat`
   - **combo**: brand token inside a hyphenated / joined label (`brand-secure-login`) → `brand.combosquat`; + bait word → also `brand.with-bait-word`
   - **in subdomain**: brand token or an official domain in the **subdomain** of another site (`brand.com.secure-login.test`) → `brand.in-subdomain`
   - **in path/userinfo**: brand domain appears in the path or before `@` → `brand.in-path` / covered by `url.userinfo-looks-like-domain`
   - return the brand id and the matched part (for evidence + anatomy marks)
4. **False positives matter as much as hits.** Test a negative list: real-looking but unrelated domains (short tokens inside normal words, e.g. a 3–4-letter brand token inside a longer word must **not** match; plain dictionary words; the brands' own subdomains). Short tokens (< 5 chars) only match as a whole label or hyphen part.
5. Tests: one **fictional brand** list fixture (e.g. *Northwind Bank*, `northwindbank.example`) to test the algorithms independently of the real data, plus a smaller set of real-brand cases.

**Checks:** `npm run check`.

## Part e — Wiring, anatomy data, performance, fixtures, small UI
1. `src/core/url/analyse-payload.ts` — `analyseLinks(payload: ParsedPayload): UrlAnalysis[]` for every link (max 10; extra → fact `url.many-links` on the payload level, documented), including the `url` payload itself, `intent` fallback URLs, `bookmark` URLs, contact/calendar URLs, nested URLs.
2. **Anatomy segments** (data for the Step 06 view, `docs/DESIGN.md` §7):
   ```ts
   interface AnatomySegment {
     part: 'scheme' | 'userinfo' | 'subdomain' | 'registrable' | 'suffix' | 'port' | 'path' | 'query' | 'fragment';
     text: string;                     // display text (Unicode host where safe)
     marks: { start: number; end: number; fact: UrlFact | 'brand' }[];
   }
   ```
   plus `visitDisplay` = the registrable domain to show in *"You would actually visit: …"* (for IPs: the IP; for private suffixes: the full site name). Unit tests for typical and tricky URLs (userinfo, IDN, deep subdomain).
3. **Performance / bundle:** the parsers + analysis + PSL must **not** be in the first page load. Either run `parsePayload` + `explainPayload` + `analyseLinks` **in the decoder worker** (it is already loaded on the first photo, and everything is pure) or load them with a dynamic `import()` on first result. Choose, explain, and report: initial home-page JS (target ≤ 30 kB gzip), the analysis chunk size, and analysis time for a long URL.
4. **URL corpus:** `tests/fixtures/urls.json` — at least 120 cases `{ input, expectedFacts: [...], notFacts: [...], visit }` covering every fact and the negative list. Table-driven test. Use reserved domains / fictional brands, except for the real-brand detection cases.
5. **QR fixtures** (extend `payloads.py`, keep `--check` green): Cyrillic homograph of a fictional-looking domain in `xn--` form, Unicode form, `@` trick, decimal-IP URL, shortener, dynamic-QR redirect, deep-subdomain trick, nested `redirect=` URL, `.apk` download, the parking example `https://paymeter-c1ty.test/pay`, an `intent://` with a look-alike fallback URL.
6. **Fuzz** (seeded): `analyseUrl` on arbitrary strings and on URL-shaped strings built from tokens (`@`, `%`, `xn--`, IPs, brand tokens, Unicode letters) → never throws, < 50 ms, `facts` only known ids, anatomy texts joined equal the display URL.
7. **Small UI hookup** (full card is Step 06): for each link show *"You would actually visit: **domain**"* and the list of fact notes (neutral, plain English, no severity words), and now also show Step 03's `whatHappens` and `notes`. Render all code text with `visibleText()`. Still nothing clickable.
8. E2E: homograph, `@` trick, nested redirect and parking fixtures show the right "visit" domain and notes; guard proves **zero** requests to the scanned domains; axe 0 violations light + dark.
9. Screenshots `docs/screenshots/step-04/` (phone + desktop, light + dark): homograph, `@` trick, parking example.

**Checks:** `npm run check`, `npm run test:e2e`, fixtures check, `npm run psl:check`, confusables `--check`.

---

## Acceptance criteria
1. `git status` clean at the start (Step 03 committed **and pushed**, CI green).
2. PSL via tldts (ICANN + private, documented); `tlds.ts` uses it; weekly freshness workflow exists.
3. `parseLink` matches WHATWG URL (tests against `new URL` for many inputs); punycode decoded for display.
4. Confusables data generated from a pinned, checksummed Unicode version with `--check`; licence file added.
5. Mixed-script, whole-script confusable and confusable characters detected; legit single-script IDNs not flagged (tests).
6. All facts in `url-facts.ts`, each with a plain-English note (test).
7. Brand list ≈ 40 entries with a cited source, verified official domains; official domain gives `brand.official-domain` and no look-alike facts; negative list passes.
8. Data files have schema, test, source, date, licence in `data/README.md`; no invented lists (abused TLDs only with a source).
9. URL corpus ≥ 120 cases passes; fuzz and slow-input tests pass.
10. Analysis is not in the first page load; initial JS ≤ 30 kB gzip (or the reason why not).
11. No request to any analysed URL (guard); nothing clickable.
12. Rules about headlines/`visibleText()` added to `CLAUDE.md` and `DESIGN.md`.
13. New fixtures deterministic; `docs/PROGRESS.md` updated; screenshots in `docs/screenshots/step-04/`.
14. Report with section 0, final types (`LinkModel`, `UrlAnalysis`, `AnatomySegment`), the full fact list, sources of every data file, versions, sizes.
15. Step 05 was **not** started.

## Report: extra things to include
- The full list of URL facts and brand facts with one line each (Step 05 turns them into rules and scores).
- Which facts can also happen on normal, honest links (Step 05 needs this to keep scores fair).
- The main differences from Chromium's IDN display rules.
- The brand list source and any brands left out because a domain could not be verified.

## Commit message
`feat: step 04 URL and domain analysis (PSL, homographs, look-alikes, link facts)`
