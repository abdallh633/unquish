# Step 06 — Result card, URL anatomy & safe actions

> **For Claude Code.** Do **only** this step. Work in the order a → e and run the checks after each part. If the chat gets long, stop after a **finished** part, write the report with "⚠️ Partly complete", and say which parts are done.

## Goal
Turn the working-but-plain result into the **real product screen**: a calm result card that a non-technical person understands in 3 seconds, the signature **URL anatomy** view, and **safe actions only** (Copy, Show full link, Open anyway with a warning — never auto-open). Also: a copy-edit pass so every sentence on the site reads like natural, plain English, and a first cross-browser run.

**Not in this step:** deploy (Step 07), camera (Step 08), PWA (Step 09), guide pages (Step 10).

## Context from Step 05 (read `docs/build-log/reports/STEP_05_REPORT.md`)
- The worker sends `ScanResult` = `{ ok: true, ms, codes: CodeReport[], scan: ScanAssessment }` or an error. `CodeReport` has `type`, `flags`, `explanation`, `isLink`, `links: LinkReport[]`, `assessment: Assessment` (`level`, `score`, `findings`, `positives`, `headlineRuleId`).
- `Finding.evidence` can hold attacker text → only via `visibleText()`. For brand rules it's the brand name from our list.
- `UrlAnalysis` has `visitDisplay`, `anatomy: AnatomySegment[]` (marks count from the start of each segment; all segment texts together = the address with a readable host), `nested`.
- With a sticker warning, never show a green level for a single code (Step 05 already words this).
- Old neutral notes (`LinkReport.notes`, `Explanation.notes`) now repeat the findings → move them behind "Technical details".
- The status line already says the level (screen readers).
- First page load: 6.7 kB gzip. Keep the UI code small; nothing heavy on the first load.
- Rules from `CLAUDE.md`: headlines never repeat code text; code text only via `visibleText()`; nothing opens by itself.

## Planner decisions (apply them)
1. **Copy edit (Part a).** The report texts are in simple English for the owner — that's right for reports. But the **website** is read by the public and by recruiters, so every user-facing sentence (`rules.json` titles/details, `notes.ts`, `link-notes.ts`, `explain.ts`, error messages, UI labels) must read like **natural, idiomatic plain English** (short sentences, everyday words, ~B1 level, no jargon without a short explanation). Examples of the kind of fix needed:
   - "opens something else than you see" → "opens something different from what you see"
   - "The name of the website is written in codes" → "Part of the website name is hidden using % codes"
   - "Read it slowly, word by word." → keep, it's good
   - "Do not open it." → "Don't open it." (contractions are fine and friendlier)
   Keep the meaning and the rule severity exactly. Keep the existing words tests passing (length, no emoji, no `!`). Add a short **style guide** section to `docs/DESIGN.md` §9 (voice, preferred words: "website name", "link", "code"; words to avoid). List every changed sentence in the report as *old → new*, so the owner can review it.
2. **Bidi in normal Arabic/Hebrew/Persian text (fairness fix).** `unicode.bidi` currently fires for normal right-to-left text. Split it: **override/embedding/isolate controls** (U+202A–202E, U+2066–2069) stay `unicode.bidi`; the simple **marks** (U+200E LRM, U+200F RLM, U+061C ALM) only count when the text has **no** letters from right-to-left scripts. Same idea for ZWNJ/ZWJ (U+200C/U+200D) in `unicode.invisible`: allowed next to Arabic/Persian/Indic letters and in emoji sequences. Inside **links** nothing changes (still Likely dangerous). Tests for honest Arabic, Hebrew, Persian texts and for an attack with RLO in a file name.
3. **Shared-host brand pages** (`microsoft.github.io` → Be careful): accepted as is. We can't verify who owns a subdomain; the wording must make clear it *may* be real.

---

## Part a — Copy edit + fairness fix
1. Do the copy edit from decision 1 for **all** user-facing text. Keep ids, points and levels unchanged. Re-run the rules schema check and the words tests.
2. Do the bidi/invisible fix from decision 2 (Step 03 code in `src/core/text/unicode.ts` / flags). Update golden levels if they change, and explain each change.
3. Re-run `npm run eval -- private/eval/top.txt` and the attack set; numbers must stay within the Step 05 targets.

**Checks:** `npm run check`, eval.

## Part b — Result card
Follow `docs/DESIGN.md` §6–§9 (layout, components, words). Use the existing helpers (`el()`, `icon()`, `severityBadge()`, `visibleText()`, `keyValueList()`).

Structure for **one code** (top to bottom):
1. **Banner**: level badge (icon + label) + the headline finding title (`headlineRuleId`) as the main sentence; for `safe`, "No warning signs" + the sub-line. Severity colours from tokens, muted.
2. **What it is**: `explanation.typeLabel` + `headline` + `whatHappens`.
3. **Where it goes** (links only): the **URL anatomy** (Part c) and *"You would actually visit: **…**"* (`visitDisplay`).
4. **Findings**: every finding as a **Finding row** (severity icon, title, detail; `evidence` in an expandable "Show what we found" with `visibleText()`), most important first, then **good signs** (`positives`) in a quieter style. Nested-link findings say "In the link inside this link".
5. **Details**: the key-value list (secrets masked, Show toggle — keep Step 03 behaviour).
6. **Actions** (Part d).
7. **Technical details** (collapsed `<details>`): raw content (with `visibleText()` markers, secret raw stays masked), the old neutral notes, payload type, flags/facts ids, score, decode time. Useful for experts and recruiters, out of the way for everyone else.

**Several codes:** the scan banner ("The whole photo") with scan findings first (sticker warning on top), then one compact card per code (collapsed by default except the worst one), numbered "Code 1 of 3". On desktop/landscape optionally show the photo with numbered outlines of the code positions (canvas; **only** if simple and the image stays local and is released after — otherwise skip and say so).

**Phone layout:** the result appears below / over the scanner like a sheet: banner first and visible without scrolling on a 390×844 screen, a clear **"Scan another code"** button (clears the result and releases all memory of the image and text). Focus moves to the result heading after a scan; `aria-live` status stays.

**Checks:** `npm run check`.

## Part c — URL anatomy component
`src/ui/url-anatomy.ts` — the signature element (`DESIGN.md` §7):
1. Render `anatomy` segments in mono: registrable part highlighted (weight 500, `--text`, light background), everything else `--text-muted`, wrapping with `overflow-wrap: anywhere`.
2. **Marks** (`AnatomyMark`): underline the marked characters and add a small **number**; below the address, a numbered list explains each mark with the matching finding title ("1 — This letter is Cyrillic, not Latin"). Numbers link to the finding row (in-page anchor, no navigation outside).
3. Userinfo (`@` trick), deep subdomains and long paths must be readable on a phone: long path/query collapse with "Show full link" (expands in place).
4. Hidden characters inside the address use the same markers as `visibleText()`.
5. Accessible: the anatomy has a text alternative that reads the address part by part ("Website name: …, real site: …"), not character soup.
6. Unit/DOM tests for: plain link, `@` trick, homograph (Unicode display + marks), deep subdomain, IP, very long link, nested link.

**Checks:** `npm run check`.

## Part d — Safe actions
1. **Copy link** (copies the browser-normalised `href`) and **Copy text** (raw content) — Clipboard API on user click, toast "Copied". Secrets: copy only after an explicit action, never shown in the toast.
2. **Show full link**: expands the anatomy (Part c).
3. **Open anyway** — only for `http`/`https` links with a non-null `href`:
   - Never rendered as a normal link in the card. The button opens a native **`<dialog>`** (modal, focus trapped, Escape closes, focus returns) that repeats the level, the headline finding and *"You would actually visit: …"*.
   - For **Likely dangerous**: the confirm button is disabled until the person ticks *"I understand the risk"*; the dialog's default/focused button is **Cancel**.
   - On confirm: open `href` (not the raw text) in a new tab with **`noopener,noreferrer`** (e.g. create an `<a target="_blank" rel="noopener noreferrer">` with DOM APIs and click it, or `window.open(href, '_blank', 'noopener,noreferrer')` — check which works under our COOP/Trusted Types and report). `Referrer-Policy: no-referrer` stays.
   - No prefetch, no preconnect, no image or favicon load for the target — ever.
   - **Not offered** for `javascript:`, `data:`, dangerous schemes, `intent:`, app links, or links with `url.not-openable`. Explain in one line why ("We don't open this kind of link").
4. **Other types:**
   - Wi-Fi: show network name, security, password (masked + Show + Copy password). **No connect button** (browsers can't, and we don't want to).
   - Phone / SMS / email: show the number/address/message, **Copy** only. No `tel:`/`sms:`/`mailto:` links.
   - Payments: Copy fields (IBAN, address, amount). Never "Pay".
   - 2FA secret: Copy secret only behind Show; extra warning line.
5. ESLint/test: no `href` attribute with code content exists in the DOM anywhere except inside the Open-anyway flow at the moment of opening (a DOM test scans the result card).

**Checks:** `npm run check`.

## Part e — Tests, cross-browser, screenshots
1. **E2E (Chromium)**: for the parking example, `@` trick, homograph, honest link, WPA Wi-Fi, open Wi-Fi, EMVCo, otpauth, `javascript:`, sticker image:
   - banner level + headline correct; anatomy shows the right registrable part and marks
   - "Open anyway": dialog appears; for danger the confirm is disabled until ticked; Cancel returns focus; confirm opens **exactly** the expected `href` in a new page with no `opener` — **the request must not leave the machine**: add a narrow, explicit guard allowance for this one test (expected popup URL only) and `route.abort()` it; the guard stays strict everywhere else
   - no Open button for `javascript:`, Wi-Fi, payments
   - Copy puts the expected text on the clipboard (grant clipboard permissions in the test)
   - "Scan another code" clears everything
   - keyboard-only run through the card and dialog
   - axe 0 violations light + dark, including the open dialog and expanded details
2. **Cross-browser:** add Playwright **Firefox** and **WebKit** projects for the UI e2e set (decoding included). Check what each supports (Trusted Types, `<dialog>`, clipboard, `createImageBitmap`) and how the guard behaves. Tests that can't work in a browser are skipped **with a reason**, never silently. Report the result per browser. CI: add them if they run in a reasonable time (< 10 min total); otherwise run them nightly and say so.
3. **Lighthouse (local, preview build):** run it once on `/` (mobile) and report the 4 scores. Target ≥ 95 (final check is Step 11).
4. Screenshots `docs/screenshots/step-06/` (phone 390×844 + desktop, light + dark): danger link with anatomy marks, honest link, open Wi-Fi, payment, sticker scan (several codes), Open-anyway dialog (danger, unticked).

**Checks:** `npm run check`, `npm run test:e2e` (all projects you added), fixtures check, eval.

---

## Acceptance criteria
1. `git status` clean at the start (Step 05 committed and pushed, CI green).
2. Copy edit done for all user-facing text; style guide added to `DESIGN.md` §9; changed sentences listed (old → new); ids/points/levels unchanged.
3. Bidi/invisible fairness fix done with tests; eval and attack set still within targets.
4. Result card follows Part b; banner visible without scrolling on 390×844; several-code layout with the scan banner first.
5. URL anatomy with highlighted registrable part, numbered marks linked to findings, readable on phone, accessible text alternative.
6. Safe actions as in Part d: Open anyway only for http(s), dialog with tick box for danger, `noopener`/`noreferrer`, no prefetch; Copy works; no code-content `href` in the DOM (test).
7. "Scan another code" clears the result and releases image/text.
8. E2E pass in Chromium; Firefox/WebKit results reported (skips have reasons); guard strict except the one explicit Open-anyway allowance.
9. axe 0 violations light + dark incl. dialog; keyboard-only flow works.
10. First page load still small (report gzip size; target ≤ 30 kB).
11. Local Lighthouse scores reported.
12. `docs/PROGRESS.md` updated; screenshots in `docs/screenshots/step-06/`.
13. Report with section 0, new exports (card, anatomy, dialog, actions), browser support table, sizes.
14. Step 07 was **not** started.

## Commit message
`feat: step 06 result card, URL anatomy and safe actions`
