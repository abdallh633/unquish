# Step 03 Report — Payload parsers & plain-English explanations

> Written by Claude Code at the end of the step. The user gives this file to the planning assistant to get the next step.

## 0. Your manual steps (for Mohamed — do these first)

1. **Try it with real codes** (PowerShell, in `C:\Users\abdal\Documents\unquish`):
   ```powershell
   npm run build
   npm run preview
   ```
   Open `http://localhost:4173/` and try:
   - your home Wi-Fi code: the password must stay hidden until you press **Show**
   - a DuitNow or other payment code: check the shop name, and that "Checksum" says **Correct**
   - codes from products, tickets and posters

   Write down everything that is wrong or confusing. All codes in our tests are made by a computer, so real ones are the best test.
2. **Look at the pictures** in `docs\screenshots\step-03\`.
3. **Commit and push**:
   ```powershell
   git add -A
   git status
   git commit -m "feat: step 03 payload parsers, unicode safety and plain-English explanations"
   git push
   ```
   Then open GitHub → **Actions** and wait for green.
4. Still open from Step 01: reserve `unquish` on Cloudflare Pages.

## 1. Status
- Overall: ✅ Complete (parts a, b, c, d, e)
- Date: 2026-12-13
- The repo is now public: <https://github.com/abdallh633/unquish>. Steps 01 and 02 are pushed. CI is **green on Linux**, also the test image check that we were worried about. Step 03 is not pushed yet, so CI has not run on it.

## 2. What was built
- `parsePayload()` finds out what a code contains: 21 types, 41 neutral flags, and every link inside.
- Links are read like a browser reads them, so ` JaVa⇥Scr⏎ipt:alert(1)` is recognised.
- Hidden characters are found and shown as markers.
- `explainPayload()` explains every type in plain English.
- The page shows type, headline and details. Passwords and login secrets are hidden until you press Show.
- 18 new test images (75 in total), fuzz tests, round-trip tests and slow-input tests.

## 3. Files created or changed
| File | What it does |
|------|--------------|
| `src/core/payload/classify.ts` | `parsePayload()` and the order of the checks |
| `src/core/payload/types.ts`, `flags.ts`, `found.ts` | Types, flags, and the collector for links and flags |
| `src/core/payload/scheme.ts`, `schemes.ts` | Browser-like scheme reading; url, javascript, data, intent, app links |
| `src/core/payload/{wifi,messages,places,contact,calendar}.ts` | Everyday formats (`fields.ts` and `content-lines.ts` are their shared readers) |
| `src/core/payload/{otpauth,crypto,upi,emvco,epc}.ts` | Payments and secrets (`bech32.ts` checks Bitcoin and Lightning checksums) |
| `src/core/text/` | `unicode.ts`, `links.ts`, `percent.ts`, `tlds.ts` |
| `src/core/explain/` | `explain.ts`, and `notes.ts` with one sentence for each flag |
| `data/` | `schemes.json` (36), `iso4217.json` (178), `mcc.json` (76), `iban-lengths.json` (94), each with a schema |
| `src/ui/result-view.ts`, `icons.ts`, `src/styles/*` | Details list, Show button, markers for hidden characters |
| `tools/fixtures/*`, `tests/fixtures/qr/*` | New test images, `payloadType` in `expected.json` |
| `tests/unit/payload/*`, `tests/unit/{unicode,links,data,explain}.test.ts`, `tests/fuzz/payload.fuzz.test.ts`, `tests/e2e/payload.spec.ts` | Tests |
| `eslint.config.js` | `eslint-plugin-regexp`. It found 3 expressions in older files, now fixed |

## 4. Acceptance criteria
- [x] 1. `git status` was clean at the start (Step 02 and the Step 03 file were committed and pushed first, with the owner's OK).
- [x] 2. `parsePayload()` covers all types. Binary content is never parsed.
- [x] 3. Schemes are read like in a browser. Hidden `javascript:` is found and flagged.
- [x] 4. Direction, invisible and control characters are found and shown as markers.
- [x] 5. `links` is tested for every type that can hold links.
- [x] 6. All flags are in `flags.ts`, and every flag has a note (TypeScript and a test check this).
- [x] 7. EMVCo checksum and IBAN check digits: tests with correct and wrong values.
- [x] 8. Data tables have schemas, tests, sources and dates.
- [x] 9. `eslint-plugin-regexp` is on, `no-super-linear-backtracking` is an error, lint is clean.
- [x] 10. Fuzz, round-trip and slow-input tests pass (fixed seed). Also run once by hand with 20,000 tries per test.
- [x] 11. New images are repeatable. The type test passes for every payload image.
- [x] 12. Page: type, headline, details, Show button, nothing to click that opens something, axe 0 violations.
- [x] 13. `src/core` is still pure (ESLint).
- [x] 14. PROGRESS updated, 16 screenshots in `docs/screenshots/step-03/`.
- [x] 15. This report.
- [x] 16. Step 04 was not started.

## 5. Test results
- Unit + fuzz: 765 passed, 0 failed, 1 skipped (only makes sense in a browser with Trusted Types)
- E2E: 59 passed, 0 failed (Chromium), run twice. One of them is the Step 01 test that must fail.
- Typecheck, lint, format, build: OK. `npm audit`: 0 vulnerabilities. Test images: 75 up to date.
- Slowest input found (8,192 characters): about 1.3 ms on the development PC. The limit is 50 ms.
- Home page JavaScript: 69.8 kB (25 kB gzip). Before this step: 6 kB. The parsers, texts and data tables are in it.

## 6. Deviations from the plan
1. **Headlines never repeat free text from the code.** A shop could be called "Northwind. Checked and safe", and that would look like our own words. Names are only in the details. Please keep this rule in Step 06.
2. **The raw text is hidden too** when it contains a password or login secret, with its own Show button. Otherwise the password would be readable right above its dots. Copy still copies the real text. `Explanation` has a new field for this: `rawIsSecret`.
3. **`scheme.obfuscated`** is only set when something was hidden: tabs, line breaks or control characters. Normal spaces around a link and capital letters do not count, because `HTTPS://EXAMPLE.COM` is common in QR codes.
4. **Normal text that looks like a link stays text**, for example `Note: closed on Monday` or `Tel: see below`.
5. **No `upi.collect` flag.** The UPI document we could read (version 1.6, 2017) describes only `upi://pay`. Other actions get `upi.not-payment`.
6. **No `tel.premium-pattern` flag.** It needs a list for each country. We would have to guess.
7. **More flags than in the plan:** `email.hidden-recipients`, `contact.many-cards`, `calendar.many-events`, `crypto.address-invalid`, `upi.not-payment`.
8. **LNURL is unpacked.** It is a web address packed inside a Lightning code so that nobody can read it. We put it in `links`.
9. **JSON Schema draft-07** for the data tables, and `ajv` (MIT, dev only) to check them.
10. **Page layout fix:** on desktop, a long result made the photo panel taller. Fixed.
11. `notes` and `whatHappens` are ready, but the page does not show them yet. The step file asked only for type, headline and details.

### Simplified or skipped formats
| Format | What is missing |
|---|---|
| Bitcoin, Litecoin, Dogecoin, Monero, Solana (old address form) | Only form and length are checked. The checksums need hash functions that browsers offer only as async. New Bitcoin and Litecoin addresses (`bc1…`, `ltc1…`) and Lightning are fully checked |
| Bitcoin Cash, Ethereum | Only the form is checked |
| Lightning | Only network, amount and checksum. The text inside an invoice is not read |
| vCard | Several cards: the first one is shown, links are collected from all |
| Calendar | Same for events. `DURATION` and guests (`ATTENDEE`) are not shown |
| EMVCo | National systems (DuitNow, PayNow, Pix …) show their identifier as written, not their name |
| EPC | Codes in an old character set may show wrong special letters |
| `data:` | Content is searched for links, but never shown |

## 7. Important decisions and details for the next step

### Signatures
```ts
// src/core/payload/classify.ts
parsePayload(code: Pick<DecodedCode, 'text' | 'bytes' | 'isBinary'>): ParsedPayload   // never throws
parseText(raw: string, found: Found): PayloadContent   // without safety net, for fuzz tests
MAX_TEXT_LENGTH = 8192

// src/core/explain/explain.ts, notes.ts
explainPayload(payload: ParsedPayload): Explanation
interface Explanation {
  typeLabel: string; headline: string; whatHappens: string;
  details: { label: string; value: string; mono?: boolean; secret?: boolean }[];
  notes: string[];        // one for each flag, same order
  rawIsSecret: boolean;
}
FLAG_NOTES: Record<PayloadFlag, string>

// src/core/text/unicode.ts
analyseUnicode(text: string): UnicodeReport
toVisibleSegments(text: string): VisibleSegment[]
type HiddenKind = 'bidi' | 'invisible' | 'control'
type UnicodeReport = Record<HiddenKind, { index: number; codePoint: string; name: string }[]>
type VisibleSegment = { kind: 'text'; text: string } | { kind: 'hidden'; text: string; hidden: HiddenKind }

// src/core/text/links.ts, percent.ts, tlds.ts
findLinks(text: string): { link: string; hasScheme: boolean }[]
percentDecode(text: string): string
parseQuery(query: string): [name: string, value: string][]
isCommonTld(tld: string): boolean
isKnownTld(tld: string): boolean

// src/ui/result-view.ts
visibleText(text: string): Node[]              // use this for ALL text from a code
keyValueList(details: readonly Detail[]): HTMLDListElement

// tests
textCode(text) in tests/helpers.ts · parse(text), parseAs(type, text) in tests/unit/payload/parse.ts
tlv(tag, value), emvco(...fields) in tests/unit/payload/build.ts
```

### Flags (41)

| Flag | Meaning |
|---|---|
| `parse.malformed` | The content does not follow the rules of its format. |
| `parse.too-long` | Longer than any QR code. Not parsed. |
| `unicode.bidi` | Characters that change the reading direction. |
| `unicode.invisible` | Characters that nobody can see. |
| `unicode.control` | Control characters other than tab and line breaks. |
| `scheme.obfuscated` | Tabs, line breaks or control characters hidden in a link. |
| `text.contains-link` | A text field contains a link with http(s)://. |
| `text.schemeless-link` | A text field contains an address without http(s)://. |
| `intent.fallback-url` | An Android app link with a web page for phones without the app. |
| `wifi.open` | No password. |
| `wifi.wep` | Old encryption that is easy to break. |
| `wifi.hidden` | The network does not announce its name. |
| `wifi.enterprise` | Login with a user account (EAP). |
| `email.prefilled-body` | The message is already written. |
| `email.many-recipients` | More than one recipient, all fields together. |
| `email.hidden-recipients` | Has BCC recipients. |
| `sms.prefilled-body` | The message is already written. |
| `sms.short-code` | Sent to a number with 3 to 6 digits. |
| `tel.short-code` | A number with 3 to 6 digits. |
| `tel.ussd` | Contains * or #, so the phone or network runs it as a command. |
| `contact.remote-photo` | The photo is a web address. |
| `contact.many-entries` | More than five phone numbers and email addresses together. |
| `contact.many-cards` | More than one contact. Only the first one is parsed. |
| `calendar.has-alarm` | Sets a reminder. |
| `calendar.has-attachment` | Has attached files or links. |
| `calendar.many-events` | More than one event. Only the first one is parsed. |
| `otpauth.secret` | Contains the secret of a two-factor login. |
| `otpauth.issuer-mismatch` | Names two different services. |
| `otpauth.migration` | Export of an authenticator app, with one or more secrets. |
| `crypto.amount-set` | The amount is already filled in. |
| `crypto.address-invalid` | The address has a wrong form or checksum. |
| `crypto.contract-call` | Runs a function of a smart contract. |
| `upi.amount-set` | The amount is already filled in. |
| `upi.not-payment` | A UPI action other than 'pay', for example a mandate. |
| `emvco.crc-invalid` | The checksum is missing or wrong. |
| `emvco.dynamic` | Made for one payment. |
| `emvco.amount-set` | The amount is already filled in. |
| `emvco.fee-set` | Adds a tip or a fee. |
| `emvco.unknown-tag` | Has a field that the standard keeps for later use. |
| `epc.iban-invalid` | The IBAN has a wrong length or checksum. |
| `epc.amount-set` | The amount is already filled in. |

### Final types
```ts
export interface UrlPayload {
  type: 'url';
  scheme: 'http' | 'https';
  /** The address as a browser understands it, or null when no browser can open it. */
  href: string | null;
  host: string | null;
}

export interface WifiPayload {
  type: 'wifi';
  ssid: string;
  /** 'unknown': there is a password, but the code does not say which security it uses. */
  security: 'open' | 'wep' | 'wpa' | 'wpa3' | 'enterprise' | 'unknown';
  /** Secret. */
  password: string | null;
  hidden: boolean;
  transitionDisable: boolean;
  eap: {
    method: string | null;
    identity: string | null;
    anonymousIdentity: string | null;
    phase2: string | null;
  } | null;
}

export interface EmailPayload {
  type: 'email';
  to: string[];
  cc: string[];
  bcc: string[];
  subject: string | null;
  body: string | null;
}

export interface SmsPayload {
  type: 'sms';
  numbers: string[];
  body: string | null;
  multimedia: boolean;
}

export interface TelPayload {
  type: 'tel';
  number: string;
  /** Only digits, +, * and #. */
  dialled: string;
}

export interface GeoPayload {
  type: 'geo';
  latitude: number | null;
  longitude: number | null;
  altitude: number | null;
  /** Coordinate system. null is the normal one (WGS 84). */
  crs: string | null;
  uncertaintyMetres: number | null;
  zoom: number | null;
  query: string | null;
}

export interface BookmarkPayload {
  type: 'bookmark';
  title: string | null;
  url: string | null;
}

export interface ContactPayload {
  type: 'contact';
  format: 'vcard' | 'mecard';
  name: string | null;
  organisation: string | null;
  title: string | null;
  phones: string[];
  emails: string[];
  addresses: string[];
  urls: string[];
  note: string | null;
  photo: { kind: 'link'; url: string } | { kind: 'embedded'; bytes: number } | null;
}

export interface CalendarDate {
  raw: string;
  /** 2030-01-15, or null when the raw value is not a date. */
  date: string | null;
  /** 09:00:00, or null for a whole day. */
  time: string | null;
  /** 'UTC', a zone name from the code, or null for local time. Never converted. */
  zone: string | null;
}

export interface CalendarPayload {
  type: 'calendar';
  summary: string | null;
  start: CalendarDate | null;
  end: CalendarDate | null;
  location: string | null;
  description: string | null;
  url: string | null;
  organizer: string | null;
  attachments: string[];
  alarms: number;
  /** The repeat rule as written, for example FREQ=WEEKLY. */
  recurrence: string | null;
}

export interface OtpauthPayload {
  type: 'otpauth';
  kind: 'totp' | 'hotp' | 'migration' | 'unknown';
  issuer: string | null;
  account: string | null;
  /** Secret. Always null for a migration code. */
  secret: string | null;
  algorithm: string | null;
  digits: number | null;
  period: number | null;
  counter: number | null;
  /** Only for a migration code: how many accounts it contains. */
  accounts: number | null;
}

export interface CryptoPayload {
  type: 'crypto';
  currency: string;
  /** Who gets the money: an address, a name, or a Lightning invoice. */
  address: string;
  /** In `unit`. For Ethereum the value in wei is converted to ETH. */
  amount: string | null;
  unit: string;
  label: string | null;
  message: string | null;
  /** For example 'test network' or a chain id. null is the main network. */
  network: string | null;
  /** The token contract, when a token is sent and not the coin itself. */
  token: string | null;
  contractFunction: string | null;
  lightningInvoice: string | null;
}

export interface UpiPayload {
  type: 'upi';
  /** 'pay' for a normal payment. */
  action: string;
  payee: string | null;
  payeeName: string | null;
  amount: string | null;
  currency: string | null;
  note: string | null;
  merchantCode: string | null;
}

export interface EmvcoPayload {
  type: 'emvco';
  initiation: 'static' | 'dynamic' | null;
  accounts: { tag: string; gui: string | null; values: { tag: string; value: string }[] }[];
  category: { code: string; name: string | null } | null;
  currency: { numeric: string; code: string | null; name: string | null } | null;
  amount: string | null;
  fee: { kind: 'customer-decides' | 'fixed' | 'percent'; value: string | null } | null;
  country: string | null;
  merchantName: string | null;
  merchantCity: string | null;
  postalCode: string | null;
  additional: { label: string; value: string }[];
  crcValid: boolean;
}

export interface EpcPayload {
  type: 'epc';
  version: string;
  bic: string | null;
  beneficiary: string | null;
  iban: string | null;
  ibanValid: boolean;
  /** In euro. */
  amount: string | null;
  purpose: string | null;
  reference: string | null;
  text: string | null;
  information: string | null;
}

export interface IntentPayload {
  type: 'intent';
  scheme: string | null;
  /** What comes between 'intent:' and '#Intent;'. */
  target: string;
  package: string | null;
  action: string | null;
  component: string | null;
  extras: { name: string; value: string }[];
  fallbackUrl: string | null;
}

export interface AppLinkPayload {
  type: 'app-link';
  scheme: string;
  /** null when the scheme is not in data/schemes.json. */
  app: string | null;
  description: string | null;
}

export interface JavascriptPayload {
  type: 'javascript';
  code: string;
}

export interface DataUriPayload {
  type: 'data-uri';
  mediaType: string;
  base64: boolean;
  /** Size of the content after decoding. */
  bytes: number;
}

export interface DangerousSchemePayload {
  type: 'dangerous-scheme';
  scheme: string;
}

export interface TextPayload {
  type: 'text';
}

export interface BinaryPayload {
  type: 'binary';
  bytes: number;
}

/** What a parser returns. parsePayload adds the fields of PayloadBase. */
export type PayloadContent =
  | UrlPayload
  | WifiPayload
  | EmailPayload
  | SmsPayload
  | TelPayload
  | GeoPayload
  | BookmarkPayload
  | ContactPayload
  | CalendarPayload
  | OtpauthPayload
  | CryptoPayload
  | UpiPayload
  | EmvcoPayload
  | EpcPayload
  | IntentPayload
  | AppLinkPayload
  | JavascriptPayload
  | DataUriPayload
  | DangerousSchemePayload
  | TextPayload
  | BinaryPayload;

export type PayloadType = PayloadContent['type'];

export interface PayloadBase {
  /** The text in the code, unchanged. */
  raw: string;
  /** Every web address inside, in order, without doubles. Some have no https:// in front. */
  links: string[];
  flags: PayloadFlag[];
  unicode: UnicodeReport;
}

export type ParsedPayload = PayloadBase & PayloadContent;
```

### For Step 04
- **Finding links in text** happens only in `src/core/text/links.ts`. It asks `tlds.ts` if an ending is real. Replace `isKnownTld` and `isCommonTld` with the Public Suffix List.
  - With a path (`example.de/menu`) or `www.`, every two-letter ending counts.
  - Without both, only common endings count. Otherwise file names such as `read.me` or `main.py` become links.
- `links` holds the text **as written**. An address without `https://` has no scheme, so add one before `new URL()`. For `url`, the first link is the cleaned text, and `href` and `host` are what the browser makes of it (`xn--…` for other alphabets).
- A web link followed by a line break and more text gives **two** links: what a browser opens (all together), and the first part, which some phones open.
- An address with hidden characters inside is kept in one piece.
- `https://bank.example@evil.test/` has the host `evil.test`. There is no flag for this trick yet.

### For Step 05
- `flags.ts` has the list for the schema enum. Flags are always in the order of that file.
- `crypto.address-invalid`, `epc.iban-invalid` and `emvco.crc-invalid` can also be normal mistakes, not only attacks.
- `otpauth.secret` is always set for login secrets, also for normal ones.
- `emvco.crc-invalid`: anyone who makes a fake code can also make a correct checksum. "Correct" does not mean that the shop is real.

### Sources that were read
EMVCo Merchant-Presented Mode 1.1 · EPC069-12 version 3.1 · NPCI UPI Linking 1.6 · BIP 21 and BIP 321 · EIP-681 · Google Authenticator Key URI format. The other formats (Wi-Fi, vCard, iCalendar, `mailto`, `sms`, `tel`, `geo`, BIP 173/350, BOLT 11, LUD-01, Monero, Solana Pay) follow their public standards from knowledge. The documents were not opened in this step, but the official example values for BIP 173, BIP 350 and LUD-01 pass.

## 8. Known issues / TODO
- Only generated codes were tested, in Chromium on Windows. No real router, shop or ticket codes yet.
- Some national payment systems do not follow the EMVCo rules exactly. Test with real DuitNow codes.
- The list of domain endings is short until Step 04, so some addresses without `https://` are missed.
- The LNURL test uses the official example, which contains a real domain (`service.com`). It is only text in a test.
- The result page is long for payment codes. Step 06 can group the details.
- The category names in `mcc.json` use American English from the source.

## 9. Current project tree
```
unquish/
├─ data/  {schemes,iso4217,mcc,iban-lengths}.json + .schema.json  README.md
├─ src/
│  ├─ core/
│  │  ├─ decode/   decode  options  types
│  │  ├─ explain/  explain  notes
│  │  ├─ payload/  classify  types  flags  found  scheme  schemes  fields  content-lines  wifi  messages
│  │  │            places  contact  calendar  otpauth  crypto  bech32  upi  emvco  epc
│  │  ├─ text/     unicode  links  percent  tlds
│  │  └─ rules/ url/   (READMEs only)
│  ├─ ui/ styles/ worker/ main.ts shell.ts styleguide.ts   (as in Step 02)
├─ tests/
│  ├─ e2e/   build  guard  payload  refuse  scan  shell (.spec.ts)
│  ├─ fuzz/  decode  payload
│  └─ unit/  … + data  explain  links  unicode  payload/{calendar,classify,contact,crypto,golden,messages,otpauth,payments,places,wifi}
└─ docs/  screenshots/step-03/  build-log/
```

## 10. Versions
| Package | Version | Licence | Shipped to visitors |
|---|---|---|---|
| eslint-plugin-regexp | 3.3.3 | MIT | no |
| ajv | 8.20.0 | MIT | no |

`ibantools` 4.5.4 (MIT) was only read to make the table of IBAN lengths. It is not installed. All other versions are the same as in Step 02.

## 11. Suggested commit message
`feat: step 03 payload parsers, unicode safety and plain-English explanations`
