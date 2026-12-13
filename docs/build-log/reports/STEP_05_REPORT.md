# Step 05 Report — Rules engine, risk score & findings

> Written by Claude Code at the end of the step. The user gives this file to the planning assistant to get the next step.

## 0. Your manual steps (for Mohamed — do these first)

1. **Try it** (PowerShell, in `C:\Users\abdal\Documents\unquish`):
   ```powershell
   npm run build
   npm run preview
   ```
   Open `http://localhost:4173/` and test real codes from products, menus, receipts, posters and your Wi-Fi.
   **Write down every honest code that says "Be careful" or "Likely dangerous".** This is the most important feedback for Step 06.
2. **Read the rule table** in section 7. These sentences will be on the website. Note every sentence that sounds wrong or too scary.
3. **Look at the pictures** in `docs\screenshots\step-05\`.
4. **Commit and push**:
   ```powershell
   git status
   git add -A
   git commit -m "feat: step 05 rules engine, risk score, scan-level sticker check"
   git push
   ```
   `git status` must not show `private\`. Then open GitHub → **Actions** and wait for green.
5. Still open from Step 01: reserve `unquish` on Cloudflare Pages. Step 07 needs it.

## 1. Status
- Overall: ✅ Complete (parts a, b, c, d, e)
- Date: 2026-12-13
- Step 04 was committed and pushed first, CI green. Step 05 is not pushed yet, so CI has not run on it.

## 2. What was built
- Every code now gets a level (No warning signs / Information / Be careful / Likely dangerous), a score from 0 to 100, and short findings. The most important finding comes first.
- All 84 rules are in `data/rules.json`. The schema is made from the code, so a rule cannot use a flag or fact that does not exist.
- Sticker check: two codes that touch each other and lead to different websites are "Likely dangerous".
- False alarms were measured with 20,000 popular website names. Nothing was opened.
- The page shows the level and the findings above the details. Nothing can be clicked.

## 3. Files created or changed
| File | What it does |
|------|--------------|
| `data/rules.json`, `rules.schema.json` | The rules, and the schema made by `npm run rules:schema` |
| `src/core/rules/types.ts`, `atoms.ts`, `rules.ts` | Shapes, names that rules can use, loading |
| `src/core/rules/engine.ts` | `assessCode()`, `assessScan()` |
| `src/core/rules/overlap.ts` | Gap between two codes (any angle) |
| `src/core/report.ts`, `src/worker/*` | `reportScan()` in the worker |
| `src/ui/result-view.ts`, `scanner.ts`, `severity.ts`, `src/styles/scanner.css` | Level and findings on the page |
| `src/core/payload/*`, `src/core/url/*`, `src/core/explain/*` | New flag and fact, two fixes (section 6) |
| `data/brands.json`, `data/README.md` | 7 official domains changed (section 6) |
| `tools/rules/build-schema.mjs`, `tools/eval/false-positives.mjs` | `npm run rules:schema`, `npm run eval -- <list>` |
| `tests/unit/rules/*`, `tests/fuzz/rules.fuzz.test.ts`, `tests/e2e/verdict.spec.ts`, `tests/rules-helpers.ts` | Tests |
| `tests/fixtures/attacks.json`, `honest.json`, `levels.json`, `urls.json` | Expected levels |
| `tools/fixtures/*`, `tests/fixtures/qr/*` | 4 new test images (89 in total) |
| `CLAUDE.md`, `docs/DESIGN.md` §9, `ci.yml` | Planner decisions; CI checks the rules schema |

## 4. Acceptance criteria
- [x] 1. `git status` was clean at the start: Step 04 committed and pushed, CI green.
- [x] 2. Licence sentence in `CLAUDE.md`. Every official domain is a registrable domain (test). "No warning signs" in `DESIGN.md` and on the page.
- [x] 3. Schema with `--check` in CI. Tests for coverage and for the words.
- [x] 4. Engine: conditions, groups, score limit, levels, `minLevel`, good signs, nested links, several links. All tested with a tiny rule set.
- [x] 5. Scan rules with tests for rotated squares. Overlapping codes with different websites are "Likely dangerous".
- [x] 6. Expected levels for all 191 links of the corpus and all test images that have a code.
- [x] 7. 119 of 123 attacks (96.7 %) get a warning. False alarms: 0.02 % and 0.14 %.
- [x] 8. 29 honest codes from real life: none is above "Information".
- [x] 9. Engine and rules run in the worker. First page load: 6.7 kB gzip (limit 30 kB).
- [x] 10. Page: levels, findings, scan warning, nothing to click, axe 0 violations in light and dark.
- [x] 11. PROGRESS updated, 16 screenshots.
- [x] 12. This report.
- [x] 13. Step 06 was not started.

## 5. Test results
- Unit + fuzz: 2,058 passed, 0 failed, 1 skipped (only makes sense in a browser with Trusted Types)
- E2E: 90 passed, 0 failed (Chromium). One of them is the Step 01 test that must fail.
- Fuzz by hand with 20,000 tries per test: passed
- Typecheck, lint, format, build: OK. `npm audit`: 0 vulnerabilities. Test images, confusables, rules schema and `psl:check`: OK. `npm run eval`: inside the limits.

| File | Size | gzip |
|---|---|---|
| Home page JavaScript (2 files) | 14.3 kB | 6.7 kB |
| Decoder worker with analysis, lists and rules | 323 kB | 111 kB (Step 04: 102 kB) |

### Calibration
**20,000 popular names** (Tranco list, only the names):

| Level | First run | After tuning | Limit |
|---|---|---|---|
| No warning signs | 97.65 % | 97.68 % | |
| Information | 2.16 % | 2.16 % | |
| Be careful | 0.14 % (28) | 0.14 % (28) | 2 % |
| Likely dangerous | 0.05 % (10) | 0.02 % (4) | 0.2 % |

The four that are left:

| Name | Rule | Why |
|---|---|---|
| `googll.store`, `googl.com` | `link.brand-misspelled` | They imitate the name of Google. A correct warning. |
| `chatgpt-team.site` | `link.brand-with-bait` | Not an official domain that we know. A correct warning. |
| `app-analytics-services-att.com` | `link.brand-with-bait` | Probably a false alarm: a technical address for apps. We found no official page about it, so it is not on the list. Nobody prints it on a code. |

Most of the 28 "Be careful" names are technical domains of the brands, such as `cdninstagram.com`. People do not scan them.

**Attacks:** I wrote the expected levels by hand before the first run. At first 112 of 117 got a warning (95.7 %). The run showed two real gaps (section 6, points 1 and 2). After fixing them and adding more cases it is 119 of 123: 75 "Likely dangerous" and 44 "Be careful". In three cases the engine was stricter than my first guess. I agreed with the engine and changed the expected level.

The attacks that get no warning:

| Attack | Level | Why |
|---|---|---|
| `toll-payment.test`, `city-council-fines.test` | Information | Only words of a public service. Many real cities and parking companies have the same. |
| `bit.ly/…` | Information | Nobody can see the target without opening it. The finding says so. |
| `northwind-bank-login.test` | No warning signs | The company is not on our brand list, and the link has no trick. |

**What these numbers do not say:** we wrote the attack set ourselves, from tricks that we know. It is not a sample of real phishing. A new website with a normal name always gets "No warning signs". The 20,000 names have no paths and no subdomains, so real links will get more findings.

## 6. Deviations from the plan
1. **New fact `domain.address-in-front`** (46 facts now). `https://police.gov.my.pay.test/` got "No warning signs", although a whole address in front of the real one is a very common trick. Now it is "Be careful".
2. **Fix in Step 03 code:** `tel:%23%23002%23` was read as plain text, because the first sign was coded. Now it is a phone command.
3. **New flag `data.active-content`** (43 flags now). The rules could not see the difference between `data:text/html` and a harmless `data:text/plain`.
4. **`crypto.contract-call` is not set for `transfer` any more.** That is a normal payment with a token, and it would have been a false alarm.
5. **`host.whole-script-confusable` is not set under an ending in another alphabet.** `оса.рф` is a normal Russian name. Chromium does the same.
6. **Fourth scan fact `scan.overlapping-destinations`:** the same two codes overlap *and* lead to different websites. Without it, two overlapping codes of one website and a third code far away would be "Likely dangerous".
7. **"Very close" means:** the gap is under 10 % of the width of the smaller code. The QR standard asks for more space around printed codes. Two codes with the same text are never a sticker.
8. **`SeverityLevel` moved** to `src/core/rules/types.ts`, because the engine needs it and `src/core` must not import from `src/ui`.
9. **One finding for each group and for each rule.** Otherwise one trick gives three similar sentences.
10. **Good signs** have a list `cancels`. They are not shown next to a high finding, with an inner link, with text before `@`, or if the code also has other links.
11. **With one code, the level is shown once.** The block "The whole photo" comes only with two or more codes.
12. **No green badge next to a sticker warning.** The code on the sticker alone has nothing unusual. In place of "No warning signs" it says: "We found nothing unusual in this code alone. Read the warning about the whole photo first."
13. **The status line now says the level** ("Found 1 QR code. Likely dangerous."), because screen readers read this line aloud.
14. **`http` in your own network** gives no points. Routers work like this.
15. **Official domains:** removed `amazon.com.be` (planner decision 2; it was the only one that failed). Its real website now gets "Be careful". Added `adobelogin.com`, `adobe-identity.com`, `microsoftonline.us`, `microsoftonline.cn`, `microsoftonline-p.com` and `sharepointonline.com`. All are in the public network lists of Adobe and Microsoft (links in `data/README.md`).
16. **`engines` is now Node 22.18 or newer,** because the new tools load TypeScript files directly.

## 7. Important decisions and details for the next step

### Types
```ts
// src/core/report.ts
reportCode(code: DecodedCode): CodeReport
reportScan(codes: readonly DecodedCode[]): ScanReport        // the worker sends this
interface AnalysedCode { code; type: PayloadType; flags: PayloadFlag[]; explanation; isLink; links: LinkReport[] }
interface CodeReport extends AnalysedCode { assessment: Assessment }
interface ScanReport { codes: CodeReport[]; scan: ScanAssessment }
type ScanResult = ({ ok: true; ms: number } & ScanReport) | { ok: false; error: DecodeError }

// src/core/rules/engine.ts
assessCode(code: AnalysedCode, rules?: RuleSet): Assessment
assessScan(reports: readonly CodeReport[], rules?: RuleSet): ScanAssessment
highestLevel(levels: readonly SeverityLevel[]): SeverityLevel

// src/core/rules/types.ts
export interface Finding {
  ruleId: string;
  severity: RuleSeverity;
  points: number;
  title: string;
  detail: string;
  source: 'payload' | 'link' | 'nested-link' | 'scan';
  /** Which link of the code, counted from 0. For a link inside a link: the outer one. */
  linkIndex?: number;
  /**
   * The part of the code that shows it. Attacker-controlled, so only for visibleText(). For rules
   * about a brand it is the name of the brand from our own list.
   */
  evidence?: string;
}

export interface Assessment {
  level: SeverityLevel;
  /** 0 to 100. */
  score: number;
  /** The most important first, and at most one for each rule. */
  findings: Finding[];
  positives: Finding[];
  headlineRuleId: string | null;
}

export interface ScanAssessment {
  /** The highest level of the codes and of `findings`. */
  level: SeverityLevel;
  score: number;
  /** Only about the codes together. The findings of each code are in its own Assessment. */
  findings: Finding[];
  headlineRuleId: string | null;
}
```

### Formulas
- **Points of one link** = sum of its rules. In a group only the strongest rule counts. A link inside a link is rated like every other link.
- **Score of a code** = points of the payload rules + points of the worst link + 5 for every other link with 20 or more points (at most 10). The maximum is 100.
- **Level** = from 20 points "Be careful", from 60 points "Likely dangerous". A `minLevel` can only raise it. With any finding, the level is at least "Information". "No warning signs" is only possible for links and plain text without findings.
- **Level of the photo** = the highest of all codes and of the scan rules.
- **Order of findings** = severity, then points, then the order in the file.

### For Step 06
- `headlineRuleId` is the rule for the banner. It can be `null` (no finding).
- `evidence` can hold text from the code. Show it only with `visibleText()`. For brand rules it is the name of the brand from our own list. The page does not show it yet.
- The old neutral notes are still in the link boxes, so some facts are now said twice. Step 06 can remove `LinkReport.notes` and `Explanation.notes` from the page, or hide them behind "Show details".
- With a sticker warning, do not show a green level for a single code.

### The rules
#### The code as a whole

| Rule | Points | Severity / lowest level | Group | When | Title | Detail |
|---|---|---|---|---|---|---|
| `payload.javascript` | 100 | high / danger | program | `type:javascript` | This code contains a program, not a website | It starts with javascript: and would run as a program in your browser. A normal QR code never needs this. Do not open it. |
| `payload.active-data` | 90 | high / danger | program | `data.active-content` | This code contains a hidden web page | The page is inside the code itself, so there is no website address that you can check. Such pages can copy a login form. Do not open it. |
| `payload.internal-link` | 90 | high / danger | program | `type:dangerous-scheme` | This link opens something inside your device | It does not go to a website. It points to files or internal pages of a browser or computer. A normal QR code never needs this. |
| `payload.data-file` | 10 | low | program | `type:data-uri`; not `data.active-content` | This code contains a whole file | The content comes from the code itself and not from a website, so there is no address that you can check. |
| `payload.hidden-scheme` | 90 | high / danger | hidden | `scheme.obfuscated` | The link hides what it really is | Tabs, line breaks or control characters are hidden in the link. Your phone removes them and opens something else than you see. |
| `payload.hidden-in-link` | 80 | high / danger | hidden | `type:url`; one of `unicode.bidi`, `unicode.invisible` | This link contains hidden characters | The characters are invisible or change the order of the letters, so the link can look different from where it goes. A normal link has none. |
| `payload.reversed-text` | 25 | medium | hidden | `unicode.bidi`; not `type:url` | The text may not read as it looks | Hidden characters change the reading direction. They are normal in some Arabic and Hebrew texts, but they can also hide the real end of a file name or link. |
| `payload.invisible-text` | 20 | medium | hidden | `unicode.invisible`; not `type:url` | The text contains characters that you cannot see | Some languages need them, for example Persian. In other texts they can hide something. We show them as markers in the content. |
| `payload.control-characters` | 5 | low | hidden | `unicode.control` | The code contains control characters | They are not part of normal text. We show them as markers in the content. |
| `payload.malformed` | 5 | low |  | `parse.malformed`; not `type:url` | The code does not follow the rules of its format | It may have been made with a mistake. Another app may read it differently than we do. |
| `payload.too-long` | 20 | medium |  | `parse.too-long` | We could not check this text | It is longer than a QR code can hold, so we did not look inside. |
| `payload.many-links` | 20 | medium |  | `url.many-links` | We did not check all links in this code | It contains more than 10 links, and we only look at the first 10. Normal codes have one or two. |
| `payload.wifi-check` | 0 | info | wifi | `type:wifi`; not `wifi.open`, `wifi.wep` | Only join if you know whose network this is | Anyone can put up a code with any network name. Ask the staff if the name is right. Your phone may join this network again by itself later. |
| `payload.wifi-wep` | 25 | medium / caution | wifi | `wifi.wep` | This Wi-Fi has a weak, old protection | It uses WEP, which other people nearby can break. Ask for another network, or do not log in or pay while you use it. |
| `payload.wifi-open` | 20 | medium / caution | wifi | `wifi.open` | This Wi-Fi has no password | Other people nearby can join it too and may see which websites you use. Ask the staff if the name is right, and use mobile data to log in or pay. |
| `payload.wifi-enterprise` | 0 | info |  | `wifi.enterprise` | This network asks for your user account | Only type your user name and password if this is the network of your own company or school. |
| `payload.phone-command` | 30 | medium / caution | cost | `tel.ussd` | This may be a command for your phone, not a normal call | The number contains * or #. Such numbers can change settings, for example forward your calls to somebody else. Only call it if you know what it does. |
| `payload.sms-short-code` | 25 | medium / caution | cost | `sms.short-code`, `sms.prefilled-body` | Sending this message may cost money | The message goes to a short number and the text is already written. This can start a paid service. Check the price before you press Send. |
| `payload.sms-short-number` | 5 | low | cost | `sms.short-code`; not `sms.prefilled-body` | A message to a short number can cost more | Some short numbers belong to paid services. Check the price before you press Send. |
| `payload.short-number` | 0 | info | cost | `tel.short-code`; not `tel.ussd` | A call to a short number can cost more | What it costs depends on your country and provider. Hotlines and emergency services also have short numbers. |
| `payload.prefilled-message` | 0 | info |  | one of `email.prefilled-body`, `sms.prefilled-body`; not `sms.short-code` | The message is already written | Read the text and check who gets it before you press Send. |
| `payload.hidden-recipients` | 10 | low | recipients | `email.hidden-recipients` | The email also goes to hidden recipients | There are addresses in the BCC field. Check all recipients before you press Send. |
| `payload.many-recipients` | 0 | info | recipients | `email.many-recipients` | The email goes to more than one address | Check all recipients before you press Send. |
| `payload.remote-photo` | 5 | low |  | `contact.remote-photo` | The contact loads a photo from a website | When your phone loads the photo, that website can see your internet address. |
| `payload.only-first` | 0 | info |  | one of `contact.many-cards`, `calendar.many-events` | The code contains more than we show | It has several contacts or events, and we only show the first one. Check the others in your phone before you save them. |
| `payload.calendar-attachment` | 5 | low |  | `calendar.has-attachment` | The event comes with an attachment | Only open it if you know who made this event. |
| `payload.login-secret` | 0 | info | login | `otpauth.secret` | This code contains a login secret | Only add codes like this from the service's own settings page. Anyone with this code can create your login codes, so do not share a photo of it. |
| `payload.login-export` | 25 | medium / caution | login | `otpauth.migration` | This code holds the secrets of several accounts | It is an export from an authenticator app. Never share a photo of it. Only scan it with your own new phone. |
| `payload.login-mismatch` | 20 | medium |  | `otpauth.issuer-mismatch` | The code names two different services | Both names should be the same. Check in the settings of the service if this is the right code. |
| `payload.payment-check` | 0 | info | payment | one of `type:emvco`, `type:upi`, `type:epc` | Check the name and the amount before you pay | Check that the name shown in your payment app matches the shop. The name in this code is not proof, because anyone can write any name. |
| `payload.crypto-check` | 0 | info | payment | `type:crypto` | Check the address before you pay | Compare it with the address that the shop or person gives you in another way. Nobody can take a crypto payment back for you. |
| `payload.contract-call` | 40 | high / caution | payment | `crypto.contract-call` | This can give a contract power over your tokens | It does more than a simple payment. Some contracts may later take tokens out of your wallet. Only confirm it if you know exactly what this function does. |
| `payload.payment-damaged` | 25 | medium / caution | payment | one of `emvco.crc-invalid`, `epc.iban-invalid` | This payment code is damaged or was changed | Its check number is wrong. This can be an honest mistake, but it also happens when somebody edits a code. Ask the shop before you pay. |
| `payload.crypto-address-wrong` | 25 | medium / caution | payment | `crypto.address-invalid` | The payment address is wrong or not complete | This can be an honest mistake, but money sent to a wrong address is usually lost. Ask for the address again before you pay. |
| `payload.not-a-payment` | 20 | medium / caution | payment | `upi.not-payment` | This is not a normal payment | It starts another action in your payment app, for example a permission to take money again later. Read every step in the app before you agree. |
| `payload.extra-fee` | 0 | info |  | `emvco.fee-set` | The code adds a tip or a fee | Check the total amount in your payment app before you pay. |

#### Each link

| Rule | Points | Severity / lowest level | Group | When | Title | Detail |
|---|---|---|---|---|---|---|
| `link.brand-copied-letters` | 90 | high / danger | lookalike | `brand.homograph` | The name imitates a well-known brand | The website name uses look-alike letters or numbers to copy the name of a brand. Real brands do not do this. |
| `link.foreign-letters-as-latin` | 85 | high / danger | lookalike | `host.whole-script-confusable` | This address only looks like normal letters | A whole word is written in another alphabet, with letters that look the same as a to z. It leads to another website than you read. |
| `link.mixed-alphabets` | 80 | high / danger | lookalike | `host.mixed-script` | The address mixes letters from different alphabets | One word has letters from more than one alphabet. This makes a wrong address look right. Honest websites do not do this. |
| `link.brand-with-bait` | 75 | high / danger | lookalike | `brand.with-bait-word` | A brand name is used to get your trust | The address puts the name of a brand next to a word like login, pay or delivery. It is not on our list of the official websites of this brand. |
| `link.brand-misspelled` | 70 | high / danger | lookalike | `brand.typosquat` | The name is almost the same as a well-known brand | Only one or two letters are different. Such addresses are often made for people who read too fast. |
| `link.fake-office` | 60 | high / danger | lookalike | `domain.gov-words-not-gov`, `domain.digits-in-letters` | It looks like a city or government site, but it is not one | The address uses words of a public service and a number in place of a letter. It does not have a government ending. Use the official website or the machine. |
| `link.brand-on-free-service` | 35 | medium / caution | lookalike | `service.free-hosting`; one of `brand.combosquat`, `brand.in-subdomain`, `brand.other-ending` | A page on a shared website uses a brand name | Anyone can make a page there and choose the name. Go to the website of the brand yourself if the page asks you to log in or pay. |
| `link.brand-on-shared-domain` | 35 | medium / caution | lookalike | `domain.private-suffix`; one of `brand.combosquat`, `brand.in-subdomain`, `brand.other-ending` | A page on a shared website uses a brand name | Anyone can make a page there and choose the name. Go to the website of the brand yourself if the page asks you to log in or pay. |
| `link.brand-in-name` | 30 | medium / caution | lookalike | `brand.combosquat` | A brand name is only a part of this address | We do not know this address as an official website of the brand. It can be a partner or a fan page, but also a copy. |
| `link.brand-in-front` | 30 | medium / caution | lookalike | `brand.in-subdomain` | The brand name is not the real website | The brand only stands in the front part of the address. The website belongs to the name that we show under "You would actually visit". |
| `link.address-in-front` | 30 | medium / caution | lookalike | `domain.address-in-front` | Another web address stands in front of the real one | The first part looks like a whole web address, but it does not count. The real website is the name that we show under "You would actually visit". |
| `link.letters-with-marks` | 10 | low | lookalike | `host.confusable-chars` | Some letters look like other letters | They can be normal in another language, but they are also used to copy names. Read the address letter by letter. |
| `link.public-service-words` | 10 | low | lookalike | `domain.gov-words-not-gov` | It uses words of a public service, without a government ending | Many real cities and parking companies have such addresses. Compare it with the address on the machine, the letter or the official website. |
| `link.brand-other-ending` | 5 | low | lookalike | `brand.other-ending` | It has the name of a brand, but another ending | It can be the website of the brand in another country. We do not know this ending, so check it before you log in or pay. |
| `link.fake-address-in-front` | 85 | high / danger | before-at | `url.userinfo-looks-like-domain` | The link hides where it really goes | It starts with something that looks like a web address, but that part does not count. The real website comes after the @ sign. |
| `link.brand-behind-at` | 80 | high / danger | before-at | `url.userinfo`, `brand.in-path` | The link uses a brand to hide where it goes | It has extra text before an @ sign and the address of a brand at the end. None of them is the real website. |
| `link.text-before-at` | 25 | medium / caution | before-at | one of `url.userinfo`, `url.password-in-url` | The link has extra text before the @ sign | Browsers do not use this text to choose the website. Normal links for visitors do not have it. |
| `link.brand-in-path` | 25 | medium / caution |  | `brand.in-path` | The address of a brand stands at the end of the link | This part does not decide where you go. You would not visit the website of the brand. |
| `link.disguised-number` | 85 | high / danger | number | `host.ip-obfuscated` | The link hides its address in an unusual number | The website is written as a number in a form that people cannot read. Honest websites use a name. |
| `link.number-address` | 25 | medium / caution | number | one of `host.ipv4`, `host.ipv6`; not `host.private-network` | The link goes to a number, not to a name | You cannot see who owns it. Public websites normally have a name. |
| `link.local-network` | 5 | low | number | `host.private-network` | The link goes to a device near you | It opens something in your own network, for example a router or printer. This is normal when you set up a device, but not on a poster. |
| `link.twice-hidden` | 75 | high / danger | encoding | `url.double-encoding`, `url.encoded-host` | The link hides its address behind codes | Parts of the link are written as codes, and some of them twice. This hides where it goes. Honest links do not need this. |
| `link.hidden-host` | 25 | medium / caution | encoding | `url.encoded-host` | The name of the website is written in codes | Some letters are written as a % sign and a number, so you cannot read the name easily. Browsers still understand it. |
| `link.rewritten-host` | 25 | medium / caution | encoding | `host.fullwidth-or-normalised` | Your browser would change the name of this website | It is written with unusual signs that a browser turns into normal letters. Look at the name that we show under "You would actually visit". |
| `link.broken-name` | 20 | medium / caution |  | `host.punycode-invalid` | A part of the address cannot be read | It looks like a name in another alphabet, but it is not valid. We cannot show you how it is meant to look. |
| `link.encoded-path` | 8 | low | encoding | one of `url.heavy-encoding`, `url.double-encoding`; not `url.unicode-in-path` | The link is hard to read | Many letters are written as codes with a % sign. Some systems make such links, but it can also hide words. |
| `link.download` | 25 | medium / caution |  | `path.download-file` | This link may download an app or a program | A menu, a ticket or a payment does not need this. Install apps only from the app store of your phone. |
| `link.brand-without-encryption` | 20 | medium / caution | connection | `url.http`; one of `brand.homograph`, `brand.typosquat`, `brand.combosquat`, `brand.with-bait-word`, `brand.other-ending`, `brand.in-subdomain`, `brand.in-path` | A brand name, but no secure connection | The link uses http, so the connection is not encrypted. Large brands use https today. Do not log in or pay there. |
| `link.http` | 8 | low | connection | `url.http`; not `host.private-network` | The connection is not encrypted | Other people on the same network could read along. Do not type passwords or card numbers on this website. |
| `link.port` | 5 | low |  | `url.non-default-port`; not `host.private-network` | The link uses an unusual port number | Most public websites do not need one. It is normal for devices and test systems. |
| `link.not-openable` | 0 | info |  | `url.not-openable` | A browser cannot open this link | It is not complete or has a mistake, so we cannot say where it goes. |
| `link.no-domain` | 3 | low |  | `domain.no-registrable`; not `host.private-network`, `domain.private-suffix` | This is not a normal website name | Public websites have a name and an ending, like example.com. This one may only work inside a company or a home. |
| `link.changeable-target` | 0 | info | unknown-target | `service.dynamic-qr` | We can't see where this goes without opening it | It leads to a service for QR codes that sends you on to another website. Many printed codes work like this. The owner can change the target at any time. |
| `link.short` | 0 | info | unknown-target | `service.shortener` | We can't see where this short link goes without opening it | It leads to a service that sends you on to another website. If you open it, check the address in your browser before you type anything. |
| `link.ipfs` | 20 | medium / caution | shared-host | `service.ipfs-gateway` | The page is on a network where files are hard to remove | It comes from IPFS. Anyone can put a page there without giving a name. Do not log in or pay there. |
| `link.free-service` | 5 | low | shared-host | `service.free-hosting` | Anyone can make a page on this website | It is a service for forms, files or small websites. Its good name says nothing about who made this page. |
| `link.shared-domain` | 3 | low | shared-host | `domain.private-suffix` | Many different people have pages under this address | A hosting company gives these names to its customers. The name of the company says nothing about who made this page. |
| `link.sends-on` | 3 | low |  | `url.nested-url` | There is another link inside this link | The website may send you on to it. This is normal for login pages. We checked the inner link too. |
| `link.personal-data` | 3 | low |  | `url.data-in-query` | The link carries extra data | It contains an email address or a long value. The website can use it to see which code or person the visit comes from. |
| `link.very-long` | 3 | low |  | `url.very-long` | The link is very long | Long links are hard to check by eye. Look at the name that we show under "You would actually visit". |
| `link.many-parts` | 8 | low |  | `domain.deep-subdomain` | The address has many parts in front of the real name | On a small screen you may only see the first parts. The real website is the name that we show under "You would actually visit". |
| `link.many-hyphens` | 8 | low |  | `domain.many-hyphens` | The name has many hyphens | Most companies have a short name with few hyphens. Read it slowly, word by word. |
| `link.long-name` | 3 | low |  | `domain.long-label` | A part of the address is very long | Long names are hard to check by eye. Some are made by computers. |
| `link.digit-in-name` | 5 | low |  | `domain.digits-in-letters`; not `domain.gov-words-not-gov` | The name has a number between its letters | Many honest names have one, but a number can also stand in place of a letter, like 0 for o or 1 for l. |

#### Several codes in one photo

| Rule | Points | Severity / lowest level | Group | When | Title | Detail |
|---|---|---|---|---|---|---|
| `scan.sticker` | 80 | high / danger | several-codes | `scan.overlapping-destinations` | A code may have been stuck over another one | Two codes touch each other and lead to different websites. Do not open them. Ask the staff, or type the address from the sign yourself. |
| `scan.overlapping` | 30 | medium / caution | several-codes | `scan.overlapping-codes` | Two codes touch each other | Printed codes have space around them. Look closely if one of them is a sticker, and ask the staff if you are not sure. |
| `scan.different-websites` | 0 | info | several-codes | `scan.different-destinations` | The codes lead to different websites | This is normal for links to two app stores, for example. Check that you open the right one. |
| `scan.several` | 0 | info | several-codes | `scan.multiple-codes`; not `scan.different-destinations` | There is more than one code in this photo | Check that you open the right one. |

#### Good sign

- `link.official-domain`: "This is an official website of a known brand" The address is on our list of official websites. Other people may still write or share things there, so read before you pay or log in. Not together with `service.free-hosting`, `url.nested-url`, `url.userinfo`. Cancels: `link.very-long`, `link.personal-data`, `link.many-parts`, `link.many-hyphens`, `link.long-name`, `link.digit-in-name`, `link.encoded-path`.

#### Ignored on purpose

| Flag or fact | Why |
|---|---|
| `fact:url.unicode-in-path` | Normal in honest links in other languages. |
| `flag:text.contains-link` | We check the link itself. That it stands in a text means nothing. |
| `flag:text.schemeless-link` | We check the link itself. Many honest posters print only the short address. |
| `flag:intent.fallback-url` | We check the web page itself like any other link. |
| `flag:wifi.hidden` | Some honest networks hide their name. It changes nothing for the person who joins. |
| `flag:contact.many-entries` | Many honest companies have a lot of phone numbers. |
| `flag:calendar.has-alarm` | A reminder is normal for an event. |
| `flag:crypto.amount-set` | Normal for a shop. The finding about payments already says what to check. |
| `flag:upi.amount-set` | Normal for a shop. The finding about payments already says what to check. |
| `flag:emvco.amount-set` | Normal for a shop. The finding about payments already says what to check. |
| `flag:epc.amount-set` | Normal for an invoice. The finding about payments already says what to check. |
| `flag:emvco.dynamic` | Normal for a payment terminal, which makes a new code for every customer. |
| `flag:emvco.unknown-tag` | Some countries use fields of their own. It says nothing about the shop. |
| `fact:host.punycode` | Normal for honest websites in other languages. Tricky letters have their own facts. |
| `fact:host.trailing-dot` | It does not change where the link goes. |
| `fact:url.encoded-separator` | Normal in honest links of shops and document systems. |

### Facts that can still be unfair to honest codes
- **`unicode.bidi` and `unicode.invisible` in plain text:** normal in Arabic, Hebrew and Persian, but they give "Be careful" as the plan says. The text of the finding says that it can be normal. Better later: accept such signs next to letters of these alphabets.
- **Brand names on shared websites:** `microsoft.github.io` and `google.github.io` are real pages of these companies, but get "Be careful". We cannot check who owns them.
- **`brand.combosquat`:** partners, fan pages and technical domains of the brand.
- **`crypto.address-invalid`:** also for new kinds of addresses that we do not know yet.

## 8. Known issues / TODO
- Only generated codes were tested, in Chromium on Windows. No real posters or photos of real stickers yet.
- A sticker that covers the old code completely cannot be found, because then there is only one code.
- The list of popular names is in `private/eval/top.txt` on this PC. Git ignores it. CI does not run `npm run eval`.
- The licences of the Unicode data, the Public Suffix List and the shipped packages must be shown on the website (Step 07).

## 9. Current project tree
```
unquish/
├─ .github/workflows/  ci.yml  psl-freshness.yml
├─ data/  … + rules.json  rules.schema.json
├─ private/eval/top.txt   (ignored by git)
├─ src/
│  ├─ core/  report.ts  decode/  explain/  payload/  text/  url/
│  │         rules/ atoms  engine  overlap  rules  types
│  └─ ui/ styles/ worker/ main.ts shell.ts styleguide.ts
├─ tests/
│  ├─ e2e/      … + verdict
│  ├─ fixtures/ qr/  attacks.json  honest.json  levels.json  urls.json
│  ├─ fuzz/     decode  payload  rules  url
│  ├─ unit/     … + rules/{engine,images,levels,overlap,rules}
│  └─ helpers.ts  rules-helpers.ts
├─ tools/  eval/  fixtures/  psl/  rules/  unicode/  screenshots.spec.ts
└─ docs/   screenshots/step-05/  build-log/
```

## 10. Versions
Node 26.14.0, npm 11.21.3, Python 3.12.10, vite 8.4.2, typescript 6.0.3, vitest 5.1.2, fast-check 4.11.0, @playwright/test 1.66.0, eslint 10.17.0, tldts 7.6.8, zxing-wasm 3.1.9. No new packages in this step.

## 11. Suggested commit message
`feat: step 05 rules engine, risk score, scan-level sticker check`
