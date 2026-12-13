# Step 05 — Rules engine, risk score & findings

> **For Claude Code.** Do **only** this step. Work in the order a → e and run the checks after each part. If the chat gets long, stop after a **finished** part, write the report with "⚠️ Partly complete", and say which parts are done.

## Goal
Turn the neutral **flags** (Step 03) and **facts** (Step 04) into a **verdict a normal person can trust**: a level (**No warning signs / Information / Be careful / Likely dangerous**), a score, and a short list of plain-English findings, ordered by importance. All rules live in **one JSON file with a schema** (one source of truth). The scoring must be **fair to honest codes** — false alarms are measured, not guessed.

**Not in this step:** the final result card and URL anatomy view (Step 06).

## Context from Step 04 (read `docs/build-log/reports/STEP_04_REPORT.md`)
- The worker sends `CodeReport { code, explanation, isLink, links: LinkReport[] }` from `reportCode()` in `src/core/report.ts`. `LinkReport` has `analysis: UrlAnalysis` and `nested`.
- 41 payload flags in `src/core/payload/flags.ts` (+ `url.many-links`), 45 link facts in `src/core/url/url-facts.ts`, both in a fixed order.
- The report's section 7 lists which facts are **common on honest links**, **sometimes honest** and **rare on honest links**, and which facts come **together for the same trick** (e.g. `host.mixed-script` + `host.punycode` + `host.confusable-chars`). **Use that list** as the starting point for points.
- Good sign: only `brand.official-domain`, and it does **not** count together with `service.free-hosting`.
- `crypto.address-invalid`, `epc.iban-invalid`, `emvco.crc-invalid` can be honest mistakes. A **correct** EMVCo CRC does not prove the shop is real.
- Analysis runs in the decoder worker; the first page load is 6.2 kB gzip. Keep it that way: the engine and `rules.json` go into the worker, not the page.
- `SeverityLevel = 'safe' | 'info' | 'caution' | 'danger'` and `severityBadge()` exist in `src/ui/severity.ts`.

## Decisions from the planner (apply them)
1. **MPL-2.0 PSL inside `tldts`:** accepted. Add to `CLAUDE.md`: *"Shipped code: MIT, ISC, Apache-2.0, BSD, OFL. Exception: unmodified data files under MPL-2.0 (the Public Suffix List inside tldts) with a source notice. Dev-only tools may be MPL-2.0. Anything else: ask first."* The public licence page is planned for Step 07.
2. **Official domains must be real registrable domains.** `amazon.com.be` is wrong data: per the PSL, `com.be` is the registrable domain, so that site belongs to whoever owns `com.be`. Add a data test: every `officialDomains` entry must equal its own registrable domain (per tldts). Remove or fix the entries that fail and list them in the report.
3. **Honest wording for "safe":** we only check the **shape** of a link offline; we can't see the page. Rename the visible label of `safe` from "Looks safe" to **"No warning signs"**, always with the sub-line *"We checked this link offline. We can't see the page itself, so stay alert."* (for links) — update `docs/DESIGN.md` §9 and `severityLevels`. The internal id stays `safe`.

---

## Part a — Rules file and schema
1. `data/rules.schema.json` (JSON Schema draft-07, like the other tables). The `enum`s for flag/fact ids are **generated** from `flags.ts` and `url-facts.ts` (+ the scan facts of Part b): `npm run rules:schema` writes them, and a test / `--check` fails if the schema is out of date.
2. `data/rules.json` — suggested shape (adjust if needed, report the final one):
   ```jsonc
   {
     "version": 1,
     "levels": { "caution": 20, "danger": 60 },          // score thresholds
     "rules": [
       {
         "id": "link.homograph-brand",                    // stable, kebab-case, unique
         "scope": "link",                                 // "payload" | "link" | "scan"
         "when": { "all": ["fact:brand.homograph"], "any": [], "none": ["fact:brand.official-domain"] },
         "points": 70,
         "severity": "high",                              // info | low | medium | high
         "minLevel": "danger",                            // optional floor
         "group": "lookalike",                            // same trick → counted once (max points in group)
         "title": "The name imitates a well-known brand",
         "detail": "The website name uses look-alike letters to copy a brand name. Real brands don't do this."
       }
     ],
     "positives": [ { "id": "link.official-domain", "when": { … }, "title": "…", "detail": "…" } ],
     "ignored": [ { "id": "fact:url.unicode-in-path", "reason": "Common in honest links in other languages." } ]
   }
   ```
   Atoms: `flag:<id>`, `fact:<id>`, `type:<payloadType>`, `scan:<id>`. No expression language beyond `all` / `any` / `none`.
3. **Coverage test:** every flag and every fact appears in **at least one** rule, positive, or `ignored` entry (with a reason). New flags/facts in the future will fail this test until someone decides about them.
4. **Words test:** titles and details are our own words (`DESIGN.md` §9): short, plain English, no fear words, no invented numbers, and no severity word that contradicts the rule's severity. Titles ≤ 70 chars, details ≤ 220 chars. Lint them with a small test (length, no emoji, no `!`, sentence case).

**Checks:** `npm run check` (schema valid, `ajv` validates `rules.json`, coverage and words tests).

## Part b — Engine
`src/core/rules/engine.ts` (pure, no DOM, runs in the worker):
```ts
interface Finding { ruleId: string; severity: 'info' | 'low' | 'medium' | 'high'; points: number;
  title: string; detail: string; source: 'payload' | 'link' | 'nested-link' | 'scan';
  linkIndex?: number; evidence?: string }       // evidence may hold code text → UI shows it with visibleText()
interface Assessment { level: SeverityLevel; score: number; findings: Finding[]; positives: Finding[]; headlineRuleId: string | null }
assessCode(report: CodeReport, rules?: RuleSet): Assessment
assessScan(reports: CodeReport[], rules?: RuleSet): ScanAssessment   // Part b.6
```
1. **Matching:** a rule matches when all of `all`, at least one of `any` (if not empty), and none of `none` are present. Payload rules see the payload flags + type; link rules see one link's facts; nested links are assessed like links and their findings get `source: 'nested-link'`.
2. **Groups (no double counting):** inside one link, rules with the same `group` count **once** (highest points). Across several links of one code, take the **worst link** plus a small, capped extra for more risky links (document the formula).
3. **Score:** sum of the counted points, capped at 100. **Level:** from `levels` thresholds, then raised to the highest `minLevel` of any matched rule. Non-link payloads with nothing to report get **`info`** (e.g. a normal WPA Wi-Fi), not `safe`; `safe` is for links (and plain text) with no findings.
4. **Positives** never lower the level when a `high` finding exists. `brand.official-domain` may cancel only `low` findings of the same link (document which), and never counts with `service.free-hosting`.
5. **Order:** findings sorted by severity, then points, then rule order. `headlineRuleId` = the first finding (used by Step 06 for the banner).
6. **Scan level (the sticker check):** `assessScan(reports)` adds scan facts from code **positions** (`DecodedCode.position`):
   - `scan.multiple-codes` (2+ codes in one image)
   - `scan.overlapping-codes` (two code quadrilaterals intersect, or one lies inside / very close to another — polygon intersection, pure, unit-tested with rotated squares)
   - `scan.different-destinations` (2+ link codes with different registrable domains)
   Scan rules live in `rules.json` with `scope: "scan"`. Overlapping codes with different destinations = **Likely dangerous** ("A code may have been stuck over another one"). The scan level = max(code levels, scan rules).
7. Unit tests for every engine rule above, with a tiny test rule set (not the real one).

**Checks:** `npm run check`.

## Part c — The real rules
Write rules for **every** flag and fact (or put it in `ignored` with a reason). Start from the Step 04 list of honest/rare facts. Guidance (tune in Part d, report the final table):

| Situation | Level guidance |
|---|---|
| `javascript:`, `vbscript:`, `data:` with HTML/SVG/script types, `file:` and other dangerous schemes, `scheme.obfuscated` | Likely dangerous (floor) |
| `unicode.bidi` / `unicode.invisible` inside a **link** | Likely dangerous; in plain text: Be careful |
| `brand.homograph`, `host.whole-script-confusable`, `host.mixed-script`, `url.userinfo-looks-like-domain`, `brand.in-path` + userinfo, `host.ip-obfuscated`, `url.double-encoding` + `url.encoded-host` | Likely dangerous (one trick is enough) |
| `brand.typosquat`, `brand.with-bait-word`, `brand.in-subdomain` + bait word, `domain.gov-words-not-gov` + `domain.digits-in-letters` (the parking example) | Likely dangerous |
| `brand.combosquat` alone, `brand.in-subdomain` alone, `path.download-file`, `host.ipv4` (public), `url.http` + any brand fact, `service.free-hosting` + brand/bait word | Be careful |
| `service.shortener`, `service.dynamic-qr` | **Information** finding: "We can't see where this goes without opening it" — no big points (they are on most printed codes) |
| `url.http` alone, `host.private-network`, `domain.private-suffix`, `domain.deep-subdomain`, `domain.many-hyphens`, `url.very-long`, `url.nested-url` | low points |
| Wi-Fi: `wifi.open` / `wifi.wep` | Be careful (info about others seeing traffic / weak encryption); normal WPA → Information |
| `otpauth.secret` | Information level with a strong finding: *"Only add codes like this from the service's own settings page. Anyone with this code can create your login codes."* |
| `otpauth.migration` | Be careful: *"This holds secrets for several accounts. Never share a photo of it."* |
| `tel.ussd`, `sms.short-code` + `sms.prefilled-body` | Be careful (USSD codes can change phone settings such as call forwarding; short-code SMS can cost money) |
| `crypto.contract-call` | Be careful/high: can give a contract permission over your tokens |
| `emvco.crc-invalid`, `epc.iban-invalid`, `crypto.address-invalid` | Be careful: "damaged or changed" (could be an honest mistake — say so) |
| Valid payment codes (EMVCo, EPC, UPI, crypto) | Information + finding: *"Check that the name shown in your payment app matches the shop before you pay."* |
| `calendar.has-attachment`, `contact.remote-photo` | low |

Payment, Wi-Fi and secret findings must explain **what to check**, not just what's wrong.

**Checks:** `npm run check`.

## Part d — Calibration (measure, don't guess)
1. **Golden corpus:** add `expectedLevel` to every case in `tests/fixtures/urls.json` and to every payload fixture (a `level` in `expected.json` or a separate golden file). Table test.
2. **Synthetic attack set** `tests/fixtures/attacks.json` (≥ 80 fictional/realistic attack links and payloads built from the tricks we detect, including the real-brand detection cases). Target: **≥ 95 %** reach "Likely dangerous" or "Be careful"; the ones that don't are listed in the report with the reason.
3. **False-positive check with real names:** a dev script `tools/eval/false-positives.mjs <file>` that reads a **local** list of popular domains (e.g. the Tranco top 20,000 the previous step used; the list file goes in a **git-ignored** folder such as `private/eval/`, never committed) and builds `https://<domain>/` links. **Nothing is fetched.** Report the level distribution. Targets for the top 20,000: **"Likely dangerous" ≤ 0.2 %**, **"Be careful" ≤ 2 %**. List every "Likely dangerous" domain in the report with the rule that caused it, and fix the rules (or `notLookalikes`) where it's a false alarm.
4. Also run the honest **real-code shapes** we know: router Wi-Fi (WPA), shop EMVCo with correct CRC, vCard with a company URL, a calendar invite with a meeting link on an official domain, a dynamic-QR menu link → none of them may be "Likely dangerous"; Wi-Fi/payment = Information.

**Checks:** `npm run check` + the eval script.

## Part e — Wiring, small UI, tests
1. `reportCode()` adds `assessment: Assessment`; a new `reportScan()` (or similar) returns `{ codes: CodeReport[], scan: ScanAssessment }` from the worker. Update the decoder client types.
2. **Small UI** (the real card is Step 06): for the whole scan and for each code show the level with `severityBadge()` (icon + label, new "No warning signs" label + sub-line for links) and the findings (title, detail) — then the existing details. Findings text is ours; any `evidence` only via `visibleText()`. For overlapping codes, show the scan finding **above** the codes. Still nothing clickable.
3. Fixtures: add QR test images for scan rules if missing (two overlapping codes with **different** domains; two separate codes with the **same** domain → must **not** be "Likely dangerous").
4. E2E: parking example → Likely dangerous with the right headline; honest `https://www.example.com/menu` → No warning signs + sub-line; WPA Wi-Fi → Information; open Wi-Fi → Be careful; otpauth → secret finding; overlapping different-domain codes → scan warning first; guard on; axe 0 violations light + dark.
5. Fuzz (seeded): random sets of flags/facts through the engine → valid level, score 0–100, deterministic, sorted findings; random positions for `assessScan`.
6. Screenshots `docs/screenshots/step-05/` (phone + desktop, light + dark): dangerous link, honest link, open Wi-Fi, overlapping codes.

**Checks:** `npm run check`, `npm run test:e2e`, fixtures check.

---

## Acceptance criteria
1. `git status` clean at the start (Step 04 committed and pushed, CI green).
2. `CLAUDE.md` licence sentence updated; `officialDomains` registrable-domain test added and passing; "No warning signs" wording in `DESIGN.md` and the UI.
3. `rules.json` validated by a generated schema (`--check` in CI); coverage test: every flag/fact is used or ignored with a reason; words test passes.
4. Engine: all/any/none, groups (no double counting), score cap, thresholds, `minLevel`, positives rules, nested links, multi-link formula — all unit-tested.
5. Scan rules: multiple / overlapping / different destinations, with polygon tests; overlapping + different domains = Likely dangerous.
6. Golden levels for all URL-corpus cases and payload fixtures pass.
7. Attack set ≥ 95 % caught (list misses); top-20,000 false positives within target (≤ 0.2 % danger, ≤ 2 % caution), each danger case listed and explained.
8. Honest real-code shapes are never "Likely dangerous".
9. Engine + rules run in the worker; first page load still ≤ 30 kB gzip (report the size).
10. UI shows levels, findings and the scan warning; nothing clickable; axe 0 violations; e2e pass.
11. `docs/PROGRESS.md` updated; screenshots in `docs/screenshots/step-05/`.
12. Report with section 0, the final rule table (id, atoms, points, level), the formulas, calibration numbers, and the final `Assessment` / `ScanAssessment` types.
13. Step 06 was **not** started.

## Report: extra things to include
- The final rules as a readable table (Step 06 and the guide pages will reuse the wording).
- Calibration results before and after tuning.
- Any fact you think is still unfair to honest codes.

## Commit message
`feat: step 05 rules engine, risk score, scan-level sticker check`
