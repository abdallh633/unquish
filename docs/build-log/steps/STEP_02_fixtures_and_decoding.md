# Step 02 — Test fixtures + QR decoding from images

> **For Claude Code.** Do **only** this step. Work in the order a → b → c → d and run the checks after each part. If the chat gets long, stop after a **finished** part, write the report with "⚠️ Partly complete", and say which parts are done.

## Goal
Unquish can read QR codes from a **photo** (upload, drag & drop, paste) and show the **raw content** of every code it finds. Decoding runs in a **Web Worker** with a **self-hosted** WebAssembly decoder, under the real production CSP. A deterministic set of test images with an answer key proves it works, in Node **and** in a real browser.

**Not in this step:** payload types, explanations, URL analysis, risk score (Steps 03–05), camera (Step 08).

## Context from Step 01 (read `docs/build-log/reports/STEP_01_REPORT.md`)
- Use the existing helpers: `el()` from `src/ui/dom.ts`, `icon()` from `src/ui/icons.ts`, `test`/`expect`/`expectAccessible` from `tests/e2e/fixtures.ts`, `securityHeaders`/`cspDirectives` from `csp.config.ts`, `fillPlaceholders` placeholders in HTML.
- New HTML pages must be added to `build.rolldownOptions.input`. `build.assetsInlineLimit` is 0 (no `data:` URLs).
- `vite dev` sends no security headers → always verify with `npm run test:e2e` / `npm run preview`.
- **Blocker found in Step 01:** `require-trusted-types-for 'script'` + `trusted-types 'none'` makes `new Worker(url)` throw. Part a fixes this.
- Versions: Vite 8.4.2 (`rolldownOptions`), TypeScript 6.0.3, Vitest 5.1.2, Playwright 1.66.0.

## Accepted deviations from Step 01 (update docs to match)
- `@axe-core/playwright` (MPL-2.0) is accepted because it is **dev-only**. Update the licence rule in `CLAUDE.md`: *"Shipped code: MIT, ISC, Apache-2.0, BSD, OFL (fonts) only. Dev-only tools may also be MPL-2.0. Anything else: ask first."*
- TypeScript 6.0.3, `engines.node >=22.13`, `rolldownOptions`: fine, no change.

---

## Part a — Trusted Types policy for our own worker
1. In `csp.config.ts` change `trusted-types 'none'` to **one named policy**: `trusted-types unquish-worker` (no `'allow-duplicates'`). Keep `require-trusted-types-for 'script'`.
2. Create `src/ui/trusted-types.ts` — the **only** place that calls `trustedTypes.createPolicy`:
   - policy name `unquish-worker`, created once (lazy)
   - only `createScriptURL` is defined. It accepts **only** URLs that are exactly in an allow-list of our own built worker URLs (same origin, resolved with `new URL(…, location.href)`) and **throws** on anything else
   - `createHTML` and `createScript` are **not** defined, so HTML/script strings stay blocked
   - when `window.trustedTypes` doesn't exist (Firefox/Safari versions without TT), return the plain URL string — still checked against the allow-list
   - export a function like `createWorker(url: string, options?: WorkerOptions): Worker`
3. How to get the worker URL: Vite's own `new Worker(new URL(…))` / `?worker` helpers pass a plain string and will break under Trusted Types. Prefer `import decoderWorkerUrl from '../worker/decoder.worker.ts?worker&url'` (Vite returns the URL of the **bundled** worker) and pass it to `createWorker`. Verify this works in a production build; if it doesn't, choose another way and explain it in the report.
4. ESLint: add a rule that forbids `new Worker`, `new SharedWorker` and `trustedTypes.createPolicy` everywhere except `src/ui/trusted-types.ts`.
5. Tests:
   - unit: CSP contains `trusted-types unquish-worker`, not `'none'`, not `'allow-duplicates'`, and still `require-trusted-types-for 'script'`
   - e2e (real headers): our worker starts; a worker with any other URL (other path, `blob:`, `data:`) throws; `element.innerHTML = '<b>x</b>'` still throws a TypeError
6. Add this rule to `CLAUDE.md`: *"Only `src/ui/trusted-types.ts` may create Trusted Types policies or workers. Never add `createHTML`/`createScript`."*

**Checks:** `npm run check`, `npm run test:e2e`.

## Part b — Deterministic test fixtures (Python)
Create `tools/fixtures/` with a Python generator. **All payloads are fake.** Use reserved domains (`example.com`, `*.example`, `*.test`) and fictional companies (e.g. *Northwind Parking*, *Example Bank*). The fake 2FA secret must be clearly fake (e.g. `JBSWY3DPEHPK3PXP`, label `Example:demo@example.com`).

1. `tools/fixtures/requirements.txt` with **pinned** versions. Use `segno` (BSD-3) to make QR codes and `Pillow` (MIT-CMU) for image effects; `numpy` only if needed. Check current versions with `pip index versions` / PyPI — don't guess. Venv in `.venv/` (git-ignored; add `.venv/` and `__pycache__/` to `.gitignore` if missing). Add an npm script `fixtures` that runs the generator (works in PowerShell and in CI).
2. Everything **deterministic**: fixed seeds, no timestamps, no PNG/JPEG metadata (strip it).
3. Output to `tests/fixtures/qr/` with an answer key `tests/fixtures/qr/expected.json` and a `tests/fixtures/qr/README.md` (what each group tests).
4. Fixture groups (about 40–60 images, total < 5 MB):
   | Group | Examples | Expected |
   |---|---|---|
   | clean | small (v1) and large (v20+) versions; ECC L/M/Q/H | must decode |
   | payload variety | one per type planned in Step 03: https URL, http URL, `WIFI:`, `mailto:`, `SMSTO:`, `tel:`, `geo:`, vCard, MECARD, iCal VEVENT, `otpauth://`, `bitcoin:`, an **EMVCo** payload with correct CRC, `intent://`, a custom app scheme, `javascript:alert(1)`, `data:text/html,…`, plain text, UTF-8 text with non-Latin letters, a look-alike URL like `https://paymeter-c1ty.test/pay`, a very long URL (~1,500 chars) | must decode, exact text |
   | binary | bytes that are not valid UTF-8 | must decode; record bytes as hex |
   | geometry | rotated 15°/45°/90°/180°, perspective skew, mirrored | must decode (mirrored: best-effort) |
   | quality | gaussian blur (2 levels), low contrast, uneven lighting, noise, JPEG quality 30, tiny (≈ 60 px wide), huge (4000 px) | must decode or best-effort (mark honestly) |
   | inverted | light code on dark background | must decode |
   | damaged | ~10% covered with ECC H | must decode |
   | damaged beyond repair | half covered | no code |
   | multiple | 2 and 3 different codes in one image; **two overlapping codes** (a "sticker" over another — Step 06 uses this) | all codes, any order |
   | non-QR | blank image, noise, a 1D barcode-like stripe pattern, a photo-like gradient | **zero** codes (no false positives) |
5. `expected.json` shape (one entry per file):
   ```json
   { "file": "geometry/rot45-url.png", "group": "geometry", "expect": "decode",
     "codes": [{ "text": "https://shop.example/menu", "bytesHex": null }],
     "pixelSha256": "…" }
   ```
   `expect` is `"decode"`, `"best-effort"` or `"none"`. `pixelSha256` = SHA-256 of the decoded **RGBA pixel data** (not the file bytes, because PNG/JPEG encoders can differ between Windows and Linux wheels).
6. `--check` mode: regenerate into a temp folder and compare **pixel hashes** with `expected.json`; exit 1 on any difference. Add it to CI (`actions/setup-python`, Python 3.12, pip cache).
7. Generated images **are committed** (so the web tests don't need Python).

**Checks:** run the generator twice → no git changes; `--check` passes.

## Part c — Decoder in a Web Worker
1. Library: **`zxing-wasm`** (MIT; latest was 3.1.9 on 2026-12-11 — check again). Use only the **reader** build (`zxing-wasm/reader`), not `full`. Confirm in its README: QR + multiple symbols, rotation, inverted, binary bytes, and how to set the `.wasm` location.
2. **Self-host the `.wasm`**: by default the library loads the wasm from a CDN (jsDelivr). Override this (e.g. `prepareZXingModule` with `overrides.locateFile`, using the URL from `import wasmUrl from 'zxing-wasm/reader/zxing_reader.wasm?url'`). The guard must show **zero** requests to other origins. Add a unit test that fails if the CDN host string appears in `dist/` after a build (or an equivalent check).
3. Files:
   - `src/core/decode/options.ts` — the decoder options in one place (formats: QR Code (+ Micro QR if supported), `tryHarder`, `tryRotate`, `tryInvert`, `tryDownscale`, `maxNumberOfSymbols: 8`, …). Pure, shared by worker and Node tests.
   - `src/core/decode/types.ts` — e.g.
     ```ts
     interface DecodedCode { text: string; bytes: Uint8Array; isUtf8: boolean;
       position: { topLeft: Point; topRight: Point; bottomRight: Point; bottomLeft: Point };
       format: string; ecLevel?: string; version?: number }
     type DecodeResult = { ok: true; codes: DecodedCode[]; ms: number }
       | { ok: false; error: 'not-image' | 'too-large' | 'timeout' | 'decoder-failed' }
     ```
   - `src/worker/decoder.worker.ts` — receives `ImageData` (transferred buffer), returns `DecodeResult`. Lazily loads wasm once.
   - `src/ui/decoder-client.ts` — `decodeFile(file: Blob): Promise<DecodeResult>` and `decodeImageData(data: ImageData)`. Creates the worker **lazily** (first use, so the page stays fast), with `createWorker` from Part a.
4. Safety and limits (the input is untrusted — lesson: a library once froze on crafted input):
   - accept only raster images: PNG, JPEG, WebP, GIF, BMP, AVIF (HEIC if the browser can decode it). **Reject SVG.** Check by `file.type` **and** by trying `createImageBitmap`
   - max file size 25 MB, max 40 megapixels; larger photos are scaled down (keep quality high enough for tiny codes; try full size first if under the limit)
   - **watchdog**: if a decode takes longer than ~8 s, `terminate()` the worker, create a new one on the next request, and return `timeout`
   - one decode at a time; a new request cancels the old one
   - close `ImageBitmap`s, revoke object URLs, keep **no** copy of the image after decoding; never write to storage
5. Tests (Vitest, Node):
   - decode **every** fixture from `expected.json` with the same options (zxing-wasm works in Node): `decode` → exact texts/bytes; `best-effort` → if found, text must be correct (report which ones failed); `none` → zero codes
   - install **`fast-check`** (MIT, check version): fuzz the decode function with random bytes / random small images → never throws an unhandled error, always returns a `DecodeResult`; run a fixed number of runs in CI (seeded) and more with an env var
   - watchdog unit test with a fake slow worker
6. Report: the wasm file size, the JS chunk sizes, and decode time for a clean and a huge fixture.

**Checks:** `npm run check`.

## Part d — Upload / drop / paste UI (raw content only)
Follow `docs/DESIGN.md` (§6 layout, §8 components, §9 words). Build only what is needed:
1. Enable **"Upload photo"** (hidden `<input type="file" accept="image/*">`). Keep **"Scan with camera"** disabled with "Coming soon".
2. **Drop zone** on the scanner panel (keyboard accessible, visible drag state) and **paste** (Ctrl+V / ⌘V anywhere on the page, image from clipboard). Show the paste hint now.
3. While decoding: a calm busy state (`aria-busy`, no spinner animation under reduced motion).
4. Result (simple for now, real result card in Step 06):
   - "Found 1 QR code" / "Found 2 QR codes" (multiple codes listed, numbered)
   - each code: the raw text in a **mono code block** via `textContent` only, with a **Copy** button (+ small toast "Copied"). Binary payloads show hex.
   - no links, nothing clickable inside the content, nothing opened
   - errors in plain English: no code found ("We couldn't find a QR code in this image. Try a sharper, closer photo."), not an image, too large, took too long
   - results announced in an `aria-live="polite"` region
5. Small fix from Step 01: hide the theme button when JavaScript is off (e.g. `hidden` attribute removed by JS).
6. E2E tests (Playwright, real headers, guard on — **real browser decoding, not mocks**):
   - upload a representative set (at least: clean URL, rotated, inverted, multiple, overlapping sticker, binary, non-QR, damaged beyond repair, `javascript:` payload, very long URL); compare with `expected.json`
   - drag & drop one file; paste one image (use the clipboard or a synthetic `paste` event with a `DataTransfer` file)
   - the `javascript:` and `data:` payloads appear only as text: no link, no navigation, no new tab, no dialog
   - SVG upload is rejected
   - a 2nd upload replaces the 1st result
   - axe: zero violations in light + dark, with a result showing
7. Screenshots in `docs/screenshots/step-02/` (phone + desktop, light + dark): empty state, one result, multiple results, error.

**Checks:** `npm run check`, `npm run test:e2e`.

---

## Acceptance criteria
1. `git status` was clean at the start (Step 01 committed and pushed).
2. CSP uses `trusted-types unquish-worker`; only `src/ui/trusted-types.ts` creates policies/workers (ESLint rule + tests); `innerHTML` still throws in the browser.
3. Fixture generator is pinned and deterministic; `npm run fixtures -- --check` (or equivalent) passes locally and in CI; images + `expected.json` are committed.
4. All `decode` fixtures decode with exact text/bytes in Node **and** in the browser e2e set; all `none` fixtures return zero codes; `best-effort` results are listed in the report.
5. The `.wasm` is self-hosted; zero requests to other origins (guard); no CDN URL in `dist/`.
6. Decoding runs in a worker; the decoder loads only on first use; watchdog terminates a stuck decode (test).
7. Limits enforced: SVG rejected, size/pixel limits, one decode at a time.
8. `fast-check` fuzz tests pass (seeded in CI).
9. Upload, drag & drop and paste work; raw content shown only as text; Copy works; no auto-open anywhere.
10. axe: 0 violations in light + dark (empty state and with results).
11. `CLAUDE.md` updated (licence rule, Trusted Types rule); `docs/PROGRESS.md` updated.
12. Screenshots in `docs/screenshots/step-02/`.
13. Report written with section 0 filled in, exact versions + licences (zxing-wasm, fast-check, segno, Pillow, numpy if used), wasm/chunk sizes and decode times.
14. Step 03 was **not** started.

## Report: extra things to include
- Exact exported names/signatures of `decoder-client.ts`, `trusted-types.ts`, `src/core/decode/*`.
- The final `DecodedCode` shape (Step 03 parsers will receive `text` and `bytes`).
- Which fixtures are `best-effort` and which of them decoded in Node vs Chromium.
- Anything surprising in zxing-wasm (API names, options that didn't work, Node vs browser differences).

## Commit message
`feat: step 02 QR decoding in a worker, fixtures and upload/drop/paste`
