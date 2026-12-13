# Step 03 — Payload parsers & plain-English explanations

> **For Claude Code.** Do **only** this step. Work in the order a → e and run the checks after each part. This is a **big** step: if the chat gets long, stop after a **finished** part, write the report with "⚠️ Partly complete", and say which parts are done. The planner will write "Step 03b" for the rest.

## Goal
For every decoded code, Unquish knows **what kind of content it is**, extracts its fields, records neutral **facts (flags)** for the risk rules of Step 05, collects every **link** hidden inside, and explains in plain English **what would happen if you opened it**.

**Not in this step:** domain analysis (Step 04), risk score / severity (Step 05), final result card (Step 06). Parsers describe facts; they never decide "safe" or "dangerous".

## Context from Step 02 (read `docs/build-log/reports/STEP_02_REPORT.md`)
- Input is `DecodedCode` from `src/core/decode/types.ts`. Parse `text`. **If `isBinary` is true, do not parse**: return type `binary`.
- Line breaks are kept exactly (vCard/iCal fixtures use `\r\n`).
- All existing payload fixtures are in `tests/fixtures/qr/payload/`; their contents are in `tools/fixtures/payloads.py`. The EMVCo fixture has a correct CRC.
- Known issue from Step 02: invisible and right-to-left characters are shown as they are. **Part a fixes this for display** (deeper URL handling is Step 04).
- Page state: `data-state` on `.page` (`empty | busy | found | error`). Result helpers in `src/ui/result-view.ts`.
- New decoding unit tests must call `prepareDecoder()` first.

## Rules for this step
- All parsers live in `src/core/payload/` and are **pure** (no DOM, no network, no clock, no randomness). `URL` and `TextDecoder` are allowed.
- **Untrusted input:** never throw out of `parsePayload()` — malformed input becomes the best possible type plus a `*.malformed` flag. Max input length 8,192 chars (a QR holds less); longer → `text` + `parse.too-long`.
- **No ReDoS:** install `eslint-plugin-regexp` (MIT; 3.3.3 when checked — check again) and enable its recommended rules, including `regexp/no-super-linear-backtracking` as an **error**. Prefer small hand-written scanners over big regexes.
- Real brand names only as test data for "things being detected". Use fictional companies and reserved domains (`example.com`, `*.example`, `*.test`). Payment examples use test/fake identifiers (e.g. the IBAN example `DE89370400440532013000`, fake VPAs like `northwind@examplebank`).
- Every bundled data table (`data/*.json`) gets a JSON Schema, a test, and a `data/README.md` entry with its **source and date**.

---

## Part a — Core types, classifier, Unicode safety
1. `src/core/payload/types.ts` — a **discriminated union**, one variant per type, typed fields (no `Record<string,string>` bag):
   ```ts
   type PayloadType = 'url' | 'wifi' | 'email' | 'sms' | 'tel' | 'geo' | 'contact' | 'calendar'
     | 'bookmark' | 'otpauth' | 'crypto' | 'upi' | 'emvco' | 'epc' | 'intent' | 'app-link'
     | 'javascript' | 'data-uri' | 'dangerous-scheme' | 'text' | 'binary';
   interface PayloadBase {
     type: PayloadType;
     raw: string;
     links: string[];          // every URL found inside (vCard URL, intent fallback, mailto body…), deduplicated, in order
     flags: PayloadFlag[];     // neutral facts, see flags.ts
     unicode: UnicodeReport;   // from Part a.3
   }
   ```
   Adjust the exact shapes as you build, and report the final ones.
2. `src/core/payload/flags.ts` — **all** flag ids as one `const` array + type (Step 05 will build a JSON Schema enum from it). Namespaced, e.g. `wifi.open`, `wifi.wep`, `wifi.hidden`, `tel.ussd`, `sms.short-code`, `otpauth.secret`, `otpauth.migration`, `emvco.crc-invalid`, `emvco.dynamic`, `emvco.amount-set`, `epc.iban-invalid`, `scheme.obfuscated`, `intent.fallback-url`, `text.contains-link`, `text.schemeless-link`, `unicode.bidi`, `unicode.invisible`, `unicode.control`, `parse.malformed`, `parse.too-long`. Each flag has a one-line developer comment.
3. `src/core/text/unicode.ts` — `analyseUnicode(text): UnicodeReport` finds **bidi controls** (U+202A–202E, U+2066–2069, U+200E/200F, U+061C), **invisible** characters (zero-width U+200B–200D, U+2060, U+FEFF, soft hyphen U+00AD, variation selectors, tag characters U+E0000–E007F…), and **C0/C1 controls** other than `\t \n \r`. Plus `toVisibleSegments(text)` that returns segments the UI can render safely: normal text, and markers like `⟨U+202E RIGHT-TO-LEFT OVERRIDE⟩` for each hidden character (code point + short name). Unit tests for each class, including a "Trojan Source"-style string.
4. `src/core/payload/classify.ts` — `parsePayload(code: DecodedCode): ParsedPayload`.
   **Scheme detection must match how browsers read URLs** (WHATWG URL rules), because that's what a phone would do:
   - strip leading/trailing C0 controls and spaces, remove **all** ASCII tab/LF/CR, compare the scheme case-insensitively
   - so `"  JaVa\n\tScRiPt:alert(1)"` is `javascript` and gets `scheme.obfuscated` (because the raw text differs from the clean form)
   - order of checks: binary → too long → special formats with fixed prefixes (`WIFI:`, `MECARD:`, `MATMSG:`, `MEBKM:`, `SMSTO:`, `MMSTO:`, `BEGIN:VCARD`, `BEGIN:VEVENT`/`BEGIN:VCALENDAR`, EMVCo `000201`, EPC `BCD`) → schemes → plain text. Document the order in a comment.
5. First simple types (the rest in b–d):
   - `url` (`http`, `https`): `href` via `new URL()` (or `parse.malformed`), `scheme`, `host` as given. **No** domain analysis yet.
   - `javascript`, `vbscript` → `dangerous-scheme`/`javascript`; `data:` → `data-uri` (media type, `;base64`, decoded size; never decode into the UI); `file:`, `blob:`, `filesystem:`, `view-source:`, `about:` → `dangerous-scheme`.
   - `intent://…#Intent;…;end` → `intent` (scheme, package, action, component, extras; `S.browser_fallback_url` → `links` + `intent.fallback-url`).
   - any other `scheme:` → `app-link`, with a friendly app name from **`data/schemes.json`** (about 30 common schemes: `whatsapp`, `tg`, `market`, `itms-apps`, `fb`, `zoommtg`, `spotify`, `ms-settings`, … with a short neutral description each). Unknown scheme → "an app on your phone, if one is installed".
   - `text`: everything else. Find links inside: `http(s)://…` → `links` + `text.contains-link`; scheme-less `www.example.com` or `something.tld/path` (only real TLDs — use a small helper now, Step 04 brings the PSL) → `text.schemeless-link`.
   - `binary`: no parsing; `links: []`.

**Checks:** `npm run check` (unit tests for every rule above).

## Part b — Wi-Fi, email, SMS, phone, location, bookmark
1. **Wi-Fi** `WIFI:` — fields in any order: `T` (`WPA`, `WPA2`, `WPA3`/`SAE`, `WEP`, `nopass`, empty), `S`, `P`, `H` (hidden), `R` (WPA3 transition disable), EAP fields (`E`, `A`, `I`, `PH2`). Handle backslash escapes (`\;` `\,` `\:` `\\` `\"`) and optional quotes. Flags: `wifi.open` (`nopass` or no type), `wifi.wep`, `wifi.hidden`, `wifi.enterprise`. The password is a **secret** (see Part e).
2. **Email**: `mailto:` (RFC 6068: several recipients, `cc`, `bcc`, `subject`, `body`, percent-decoding) and `MATMSG:TO:…;SUB:…;BODY:…;;`. Links inside the body → `links`. Flags: `email.prefilled-body`, `email.many-recipients` (> 1), `email.hidden-recipients` (`bcc`).
3. **SMS**: `SMSTO:`/`smsto:` `number:message`, `sms:` (RFC 5724, `?body=`), `MMSTO:`. Links in the message → `links`. Flags: `sms.short-code` (number of 3–6 digits), `sms.prefilled-body`.
4. **Phone** `tel:`: number as given + a cleaned version. Flags: `tel.ussd` (contains `*` or `#` — USSD/MMI codes can change phone settings), `tel.short-code`, `tel.premium-pattern` only if you can define it without guessing per country (otherwise skip and say so).
5. **Location** `geo:` (RFC 5870): lat, lon, optional altitude, `crs`, `u`, and the Android `?q=` label/`z=` zoom. Validate ranges → `parse.malformed` if wrong. No map (no network).
6. **Bookmark** `MEBKM:TITLE:…;URL:…;;` → `bookmark`, URL → `links`.

**Checks:** `npm run check`.

## Part c — Contacts and calendar events
1. **vCard** 2.1 / 3.0 / 4.0: line unfolding, escaping (`\n \, \; \\`), parameters (`TYPE=`, `CHARSET=`, `ENCODING=QUOTED-PRINTABLE` in 2.1), grouped properties (`item1.URL`). Extract: name (`FN`/`N`), organisation, title, phones, emails, addresses, URLs (→ `links`), note (links inside → `links`), photo (`PHOTO` with a URL → `links` + `contact.remote-photo`; embedded photo → just note its size). Flag `contact.many-entries` (e.g. > 5 phones/emails) only as a neutral fact.
2. **MECARD** `MECARD:N:…;TEL:…;EMAIL:…;URL:…;ADR:…;NOTE:…;;` with escapes.
3. **Calendar** `BEGIN:VEVENT` (alone or inside `VCALENDAR`): `SUMMARY`, `DTSTART`, `DTEND`, `LOCATION`, `DESCRIPTION`, `URL`, `ORGANIZER`, `ATTACH`, `VALARM`. Dates: keep the raw value **and** parsed parts (date, time, `Z`/`TZID`) — do **not** convert time zones in core (no clock). Links (URL, description, attachments) → `links`. Flags: `calendar.has-attachment`, `calendar.has-alarm`.

**Checks:** `npm run check`.

## Part d — Payments and secrets
1. **otpauth** (`otpauth://totp|hotp/Label?secret=…&issuer=…&algorithm=…&digits=…&period=…&counter=…`): validate Base32 secret (no checksum exists; check alphabet and length). Flags: `otpauth.secret` (always), `otpauth.issuer-mismatch` (label prefix ≠ `issuer`), `parse.malformed`. The secret is a **secret**.
   `otpauth-migration://offline?data=…` (authenticator export, contains **many** secrets): type `otpauth`, flag `otpauth.migration`. If you can count the accounts with a tiny protobuf reader (≤ ~60 lines, fuzzed), do it; never show the secrets.
2. **Crypto** URIs: `bitcoin:` (BIP 21: address, `amount`, `label`, `message`, `lightning=`), `ethereum:` (EIP-681: address, `@chainId`, `/transfer`, `value`, `uint256`, token address), `lightning:` / bare `lnbc…` invoices (just recognise + network prefix + "amount in invoice: yes/no" if easy), `litecoin:`, `bitcoincash:`, `dogecoin:`, `monero:`, `solana:` (Solana Pay). Address checks: **format only** (length, alphabet, bech32 checksum if you implement it cleanly). Say clearly in the explanation that we cannot check who owns an address. Flags: `crypto.amount-set`, `crypto.contract-call` (EIP-681 function call).
3. **UPI** `upi://pay?pa=…&pn=…&am=…&cu=…&tn=…` (India): payee address, name, amount, note. Flags: `upi.amount-set`, `upi.collect` (if `mode`/params indicate a collect/request flow — only if documented; otherwise skip).
4. **EMVCo merchant QR** (starts with `000201`): TLV parser (2-digit id, 2-digit length) with **nested** templates (26–51 merchant account info, 62 additional data, 64 language, 80–99 unreserved). Verify **CRC-16/CCITT-FALSE** (tag `63`, computed over everything up to and including `6304`). Decode: point of initiation (`11` static / `12` dynamic), merchant account GUIs (e.g. reverse-domain ids), MCC (52), currency (53 → ISO 4217 alpha code), amount (54), tip/convenience fee (55–57), country (58), merchant name (59), city (60), postal code (61), bill/reference/terminal/purpose (62 sub-tags). Tables: `data/iso4217.json` (numeric → alpha, name) and a **small** `data/mcc.json` (common merchant category codes) — documented sources. Flags: `emvco.crc-invalid`, `emvco.dynamic`, `emvco.amount-set`, `emvco.fee-set`, `emvco.unknown-tag`, `parse.malformed` (bad lengths). Note: national schemes (e.g. Malaysia's DuitNow, Singapore's PayNow, Thailand's PromptPay, Brazil's Pix) build on EMVCo; show the GUI as given, don't guess the scheme unless the GUI is in a documented table.
5. **EPC / SEPA credit transfer QR** (starts with `BCD`, line-based, version 001/002): BIC, beneficiary name, IBAN, amount (`EUR…`), purpose, remittance (structured / text). Check the **IBAN mod-97** checksum and length per country (small table, documented). Flags: `epc.iban-invalid`, `epc.amount-set`.

**Checks:** `npm run check`.

## Part e — Explanations, fixtures, fuzz, small UI hookup
1. `src/core/explain/explain.ts` — `explainPayload(p: ParsedPayload): Explanation`:
   ```ts
   interface Explanation {
     typeLabel: string;        // "Website link", "Wi-Fi network", "2FA secret", …
     headline: string;         // one short sentence
     whatHappens: string;      // "If you open this, your phone would …"
     details: { label: string; value: string; mono?: boolean; secret?: boolean }[];
     notes: string[];          // neutral facts in plain English (e.g. "This network has no password.")
   }
   ```
   Rules: plain English, short sentences, `docs/DESIGN.md` §9 words. **No severity words** ("dangerous", "safe") — Step 05 adds those. Say what we **can't** know (e.g. crypto address owner). Every flag that can appear gets a note text; a unit test fails if a flag has no note.
2. **Fixtures:** extend `tools/fixtures/payloads.py` with new test codes and regenerate (keep `--check` deterministic): `MATMSG`, `sms:` with body, `tel:` USSD, `geo:` with label, `MEBKM`, vCard 2.1 quoted-printable, vCard with `PHOTO` URL, VCALENDAR with `ATTACH`, `otpauth-migration` (fake data), `ethereum:` transfer, `lightning:` (clearly fake), UPI (fake VPA), EMVCo with **wrong** CRC, EPC with valid fake IBAN and one with invalid IBAN, obfuscated `javascript:` (mixed case + tab + newline), text with a hidden bidi character, Wi-Fi with escaped `;` in the SSID. Add `"payloadType"` to each payload entry in `expected.json`. A golden test parses every fixture's text and checks the type (and key fields for a few).
3. **Fuzz (fast-check, seeded):**
   - `parsePayload` on arbitrary strings, full Unicode strings and strings built from tokens like `WIFI:`, `;`, `\\`, `BEGIN:VCARD`, `000201` → never throws, always returns a valid union member, `links` are all strings, finishes in < 50 ms
   - round-trips: build Wi-Fi strings with random fields (escaped) → parse → same fields; build EMVCo with random tags + correct CRC → parse → same fields and `crc` ok; flip one char → `emvco.crc-invalid` (or malformed)
   - a **slow-input test**: 8,192-char adversarial strings for each parser finish in < 50 ms
4. **Small UI hookup** (the real result card is Step 06): under each raw code, show the `typeLabel`, `headline`, and the `details` as the **Key-value list** component from `DESIGN.md` §8. Secrets are **masked** (`••••••••`) with a "Show" toggle button (accessible name, `aria-pressed`). Render hidden Unicode with `toVisibleSegments()` (markers styled per DESIGN tokens). Still **no links, nothing opens**. Text only via `textContent`/`el()`.
5. E2E: upload the Wi-Fi, otpauth, EMVCo, obfuscated-javascript and bidi fixtures; check the type label, masked secrets + Show toggle, the bidi marker is visible, no link/navigation; axe 0 violations light + dark.
6. Screenshots `docs/screenshots/step-03/` (phone + desktop, light + dark): Wi-Fi, EMVCo, otpauth (masked), bidi text.

**Checks:** `npm run check`, `npm run test:e2e`, fixtures check.

---

## Acceptance criteria
1. `git status` clean at the start.
2. `parsePayload()` covers all types listed in Parts a–d; binary input is never parsed.
3. Scheme detection follows WHATWG rules (tabs/newlines removed, case-insensitive); obfuscated `javascript:` is detected and flagged (tests).
4. Unicode report finds bidi, invisible and control characters; the UI shows them as visible markers.
5. `links` collects URLs from inside every type that can hold them (tests per type).
6. All flags are in `flags.ts`; every flag has an explanation note (test).
7. EMVCo CRC is verified; EPC IBAN mod-97 is verified; both with positive and negative tests.
8. Data tables (`schemes.json`, `iso4217.json`, `mcc.json`, IBAN lengths) have schemas, tests, sources and dates in `data/README.md`.
9. `eslint-plugin-regexp` is on with `no-super-linear-backtracking` as an error; lint is clean.
10. Fuzz + round-trip + slow-input tests pass (seeded).
11. New fixtures added, deterministic (`--check` passes); golden type test passes for **every** payload fixture.
12. UI shows type, headline and details; secrets masked with a Show toggle; nothing clickable; axe 0 violations.
13. `src/core` stays pure (existing ESLint rules pass).
14. `docs/PROGRESS.md` updated; screenshots in `docs/screenshots/step-03/`.
15. Report with section 0 filled in, the **final** `ParsedPayload` union and flag list, and new package versions.
16. Step 04 was **not** started.

## Report: extra things to include
- The final type union, `parsePayload` / `explainPayload` / `analyseUnicode` / `toVisibleSegments` signatures, and the full flag list (Step 05 builds rules on them).
- Where URLs are extracted from scheme-less text, and which TLD helper you used (Step 04 replaces it with the PSL).
- Any format you skipped or simplified, and why.

## Commit message
`feat: step 03 payload parsers, unicode safety and plain-English explanations`
