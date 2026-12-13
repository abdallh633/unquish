# Step 02 Report — Fixtures + QR decoding from images

> Written by Claude Code at the end of the step. The user gives this file to the planning assistant to get the next step.

## 0. Your manual steps (for Mohamed — do these first)

1. **Try it yourself** (PowerShell, in `C:\Users\abdal\Documents\unquish`):
   ```powershell
   npm run build
   npm run preview
   ```
   Open `http://localhost:4173/`. Upload a real QR code photo, paste a screenshot with Ctrl+V, and drag an image onto the page. Photos from a real camera are not tested yet, so this is the most useful check.
2. **Look at the pictures** in `docs\screenshots\step-02\` and write down what you do not like.
3. **Commit** (no push, see point 4):
   ```powershell
   git add -A
   git status          # nothing from private\, notes\ or .venv\
   git commit -m "feat: step 02 QR decoding in a worker, fixtures and upload/drop/paste"
   ```
4. **GitHub waits until the end.** You chose to push when the project is done. The repo does not exist yet, so CI has never run. When you push for the first time, expect that something small may need a fix on Linux (see section 8).
5. Still open from Step 01: reserve `unquish` on Cloudflare Pages, so nobody else takes the name.

## 1. Status
- Overall: ✅ Complete (parts a, b, c, d). CI has not run on GitHub.
- Date: 2026-12-13

## 2. What was built
- A Trusted Types policy that only approves our own worker file.
- A Python generator with 57 test images and an answer key.
- A QR decoder in a Web Worker, with the wasm file on our own site, limits and a watchdog.
- **A second scan that finds a QR code under a sticker** (see section 7).
- Upload, drag and drop, and paste. The page shows the raw content as plain text, with a Copy button.
- The theme button is hidden when JavaScript is off.

## 3. Files created or changed
| File | What it does |
|------|--------------|
| `src/ui/trusted-types.ts` | The only file that creates workers and the policy |
| `src/core/decode/types.ts`, `options.ts`, `decode.ts` | Data shapes, decoder options and limits, the decoder itself |
| `src/worker/decoder.worker.ts`, `messages.ts` | The worker and its messages |
| `src/ui/image-loader.ts` | Photo → pixels, with all file checks |
| `src/ui/decoder-client.ts` | Talks to the worker: cancel, time limits, restart |
| `src/ui/scanner.ts`, `result-view.ts`, `toast.ts` | Upload/drop/paste, result, "Copied" message |
| `src/shell.ts` | Styles + theme button, shared by all pages |
| `src/styles/scanner.css` | Styles for the scanner and the result |
| `tools/fixtures/` | `generate.py`, `payloads.py`, `requirements.txt`, `run.mjs` |
| `tests/fixtures/qr/` | Images, `expected.json`, `README.md` |
| `tests/helpers.ts`, `tests/unit/*`, `tests/fuzz/*`, `tests/e2e/*` | Tests |
| `vite.config.ts` | Removes the CDN address of the decoder from the build |
| `csp.config.ts`, `site.config.ts`, `eslint.config.js` | Policy name, worker rules |
| `.github/workflows/ci.yml`, `dependabot.yml` | Python and the test image check |
| `CLAUDE.md`, `README.md`, `docs/PROGRESS.md`, folder READMEs | Docs |

## 4. Acceptance criteria
- [x] 1. `git status` was clean at the start. Step 01 was committed, but **not pushed** (owner's choice).
- [x] 2. CSP has `trusted-types unquish-worker`. Only `trusted-types.ts` creates workers and policies (ESLint + unit + browser tests). `innerHTML` still throws.
- [x] 3. The generator is pinned and repeatable. `npm run fixtures -- --check` passes locally. It is in CI, but **CI has not run**. "Committed" happens with your commit.
- [x] 4. Every `decode` image gives the exact content in Node **and** in Chromium (all 57 images, not a sample). Every `none` image gives zero codes.
- [x] 5. The wasm file is self-hosted. No requests to other origins. No CDN address in `dist/` (`build.spec.ts`).
- [x] 6. Decoding runs in a worker, loaded on first use. The watchdog stops a stuck decode (unit test with a fake worker).
- [x] 7. SVG refused, size and pixel limits, one decode at a time.
- [x] 8. fast-check tests pass with a fixed seed. Also run once by hand with 5,000 tries per test.
- [x] 9. Upload, drop, paste and Copy work. Content is text only. Nothing opens.
- [x] 10. axe: 0 violations, light + dark, empty and with results.
- [x] 11. `CLAUDE.md` and `docs/PROGRESS.md` updated.
- [x] 12. 16 screenshots in `docs/screenshots/step-02/`.
- [x] 13. This report.
- [x] 14. Step 03 was not started.

## 5. Test results
- Unit + fuzz: 310 passed, 0 failed, 1 skipped (a test that only makes sense in browsers with Trusted Types)
- Typecheck, lint, format: clean. Build: OK. `npm audit`: 0 vulnerabilities
- E2E: 50 passed, 0 failed (Chromium). One of them is the Step 01 test that must fail.
- Test image check: `57 test images are up to date.`

### Best-effort images
| Image | Node | Chromium |
|---|---|---|
| `geometry/mirrored` | found | found |
| `quality/tiny-60px-soft` | found | found |
| `quality/blur-strong` | not found | not found |

### Sizes
| File | Size | gzip |
|---|---|---|
| `zxing_reader.wasm` | 958.8 kB | 418.9 kB |
| `decoder.worker.js` | 44.8 kB | — |
| Home page JavaScript (2 files) | 9.8 kB | 4.5 kB |

The wasm and the worker only load with the first photo.

### Times (on the development PC)
| Image | Decode in Node | Whole flow in Chromium |
|---|---|---|
| Clean, first photo | — | 110 ms (with loading the decoder) |
| Clean, next photo | 3 ms | 7 ms |
| `huge-4000px` (16 megapixels) | 203 ms | 339 ms |
| `huge-small-code` (12 megapixels) | 131 ms | 194 ms |

A phone will be slower. Measure this in Step 08.

## 6. Deviations from the plan
1. **Two scans instead of one.** See section 7.
2. **Photos are scaled down above 16.8 megapixels (4096 × 4096), not 40.** As far as we know, some iPhones give an empty canvas above that size. The user would then see "no QR code found", which is wrong. This was not tested on an iPhone. Photos above 120 megapixels are refused.
3. **Policy name:** `unquish-worker` is stored in `site.config.ts` (`site.trustedTypesPolicy`), because a Step 01 test allows the name only there.
4. **`DecodedCode` has one more field, `isBinary`.** Old QR generators write text as Latin-1 (for example `Café`). That is not UTF-8, but it is still text, so hex would be wrong for it.
5. **`DecodeError` has one more value, `cancelled`**, for a photo that was replaced by a newer one. The UI ignores it.
6. **Two time limits:** 30 s to load the decoder, then 8 s to decode. With only one limit, a slow connection would look like a bad photo.
7. **An unused worker stops after 30 s**, because its memory can still hold the last photo.
8. **Drop works on the whole page**, not only on the scanner panel. Otherwise a photo or link dropped next to the panel would replace our page.
9. **"Upload photo" is the primary button for now**, because it is the only one that works. Change this back in Step 08.
10. **No clipboard test with real Ctrl+V.** The browser test sends a paste event with a file, as the step file allows.
11. **More dev-only packages:** `pngjs` and `jpeg-js` read the test images in Node. They are old but stable, and are never shipped.
12. **Pillow has the licence MIT-CMU and numpy has several** (BSD-3-Clause, 0BSD, MIT, Zlib, CC0). Both are permissive and only used to make the test images.
13. **Refusal tests run without Playwright's trace recorder.** The recorder itself tries to read broken images from inside the page, and the CSP blocks that. The site makes no such request: checked with the recorder off and in a plain browser. The guard was not weakened.

## 7. Important decisions and details for the next step

### The sticker problem (important for Step 06)
With one scan, the decoder often finds only the sticker and misses the code below it. The sticker hides a small mark of the old code, and the decoder takes a part of the sticker for that mark.

Fix: after the first scan, the found codes are painted white and the image is scanned again, with `tryDenoise`. Measured on 336 generated images (sticker over a corner, 8 sizes, 7 positions, 2 angles, 3 error correction levels):

| Method | Hidden code missed |
|---|---|
| One scan | 118 of 336 |
| One scan with `tryDenoise` | 10 of 336 |
| Two scans | 6 of 336 |
| Two scans, second with `tryDenoise` (used) | 0 of 336 |

These are clean, generated images. Real photos will be harder. If a sticker covers one of the three big corner squares, the old code cannot be read by anyone.

### Exports
```ts
// src/core/decode/types.ts
interface Point { x: number; y: number }
interface PixelImage { data: Uint8ClampedArray; width: number; height: number }
interface DecodedCode {
  text: string;        // for binary content only a guess
  bytes: Uint8Array;   // always exact
  isUtf8: boolean;
  isBinary: boolean;   // true: show hex, do not parse as text
  position: { topLeft: Point; topRight: Point; bottomRight: Point; bottomLeft: Point };
  format: string;      // 'QRCode', 'MicroQRCode', ...
  ecLevel?: string;
  version?: number;
}
type DecodeError = 'not-image' | 'too-large' | 'timeout' | 'decoder-failed' | 'cancelled'
type DecodeResult = { ok: true; codes: DecodedCode[]; ms: number } | { ok: false; error: DecodeError }

// src/core/decode/options.ts
READER_OPTIONS, MAX_FILE_BYTES, MAX_SOURCE_PIXELS, MAX_DECODE_PIXELS
fitSize(width: number, height: number, maxPixels?: number): { width; height }

// src/core/decode/decode.ts
decodeImage(image: PixelImage, now: () => number): Promise<DecodeResult>   // changes the pixels, never throws
paintOver(image: PixelImage, position: DecodedCode['position']): void

// src/ui/decoder-client.ts
interface DecoderClient {
  decodeFile(file: Blob): Promise<DecodeResult>;
  decodeImageData(image: ImageData): Promise<DecodeResult>;  // moves the pixels to the worker
}
createDecoderClient(options?): DecoderClient

// src/ui/trusted-types.ts
createWorker(url: string, options?: WorkerOptions): Worker   // throws for any URL that is not in WORKER_URLS

// src/ui/image-loader.ts
loadImage(file: Blob): Promise<{ ok: true; image: ImageData } | { ok: false; error: DecodeError }>

// src/ui/result-view.ts, toast.ts, scanner.ts
codeList(codes: readonly DecodedCode[]): HTMLUListElement
ERROR_MESSAGES, NOT_FOUND_MESSAGE, foundMessage(count: number): string
showToast(message: string): void
initScanner(): void

// tests/helpers.ts
expected, FIXTURES, expectedBytes(), readPixels(), prepareDecoder(), toHex()
// tests/e2e/scan-page.ts
upload(page, file), contents(page), status(page), shownText(entry), NOT_FOUND
```

### For Step 03
- Give the parsers `text`, and skip them when `isBinary` is true.
- Line breaks are kept exactly. The vCard and iCal test codes use `\r\n`.
- All payload types of Step 03 already have a test image in `tests/fixtures/qr/payload/`. The contents are in `tools/fixtures/payloads.py`.
- The EMVCo test code has a correct CRC.

### Surprises in zxing-wasm
- The default `textMode` is `HRI`, which can change the text for display. We use `Plain`.
- `result.version` and `result.ecLevel` are deprecated. We read them from the JSON in `result.extra`.
- `formats: ['QRCode']` includes Micro QR, rMQR and Model 1.
- The CDN address is inside the library code, even when you set your own address. `vite.config.ts` removes it. The build fails if the library changes this text.
- Mirrored and inverted codes work without extra options.

### Other details
- `trusted-types` has only one policy. To add the service worker in Step 09, add its URL to the list in `src/ui/trusted-types.ts` and register it there.
- The page state is in `data-state` on `.page`: `empty`, `busy`, `found` or `error`.
- New unit tests that decode must call `prepareDecoder()` first.

## 8. Known issues / TODO
- **CI has never run.** The test images use whole-number maths so that Linux gives the same pixels as Windows, but this could not be tested here. The JPEG image is the most likely one to differ.
- Only tested in Chromium, with generated images. Not tested: real photos, Safari, Firefox, HEIC photos.
- Very strong blur is not readable.
- Invisible characters and right-to-left characters in the content are shown as they are. They can make a link look different from what it is. Step 04 must handle this.
- A QR code can be split over several codes ("structured append"). We show the parts as separate codes.
- Time for the second scan: about the same as the first one. Check this again for live camera frames in Step 08.

## 9. Current project tree
```
unquish/
├─ src/
│  ├─ main.ts  shell.ts  styleguide.ts
│  ├─ core/  decode/{decode,options,types}.ts   explain/ payload/ rules/ url/ (READMEs only)
│  ├─ styles/  base  components  scanner  shell  styleguide  tokens
│  ├─ ui/  decoder-client  dom  icons  image-loader  result-view  scanner  severity
│  │       theme  toast  tokens  trusted-types
│  └─ worker/  decoder.worker.ts  messages.ts
├─ tests/
│  ├─ helpers.ts
│  ├─ e2e/  build  guard  refuse  scan  shell (.spec.ts)  fixtures.ts  scan-page.ts
│  ├─ fixtures/qr/  binary clean damaged geometry inverted multiple not-qr payload quality  expected.json
│  ├─ fuzz/  decode.fuzz.test.ts
│  └─ unit/  csp  decode  decoder-client  gitignore  lint-rules  source-rules  tokens  trusted-types
├─ tools/  screenshots.spec.ts  fixtures/{generate.py,payloads.py,requirements.txt,run.mjs}
└─ docs/  screenshots/{step-01,step-02}  build-log/  (config files as in Step 01)
```

## 10. Versions
Node 26.14.0 · npm 11.21.3 · Python 3.12.10

New in this step:

| Package | Version | Licence | Shipped to visitors |
|---|---|---|---|
| zxing-wasm | 3.1.9 | MIT | yes |
| fast-check | 4.11.0 | MIT | no |
| pngjs | 7.0.0 | MIT | no |
| @types/pngjs | 6.0.5 | MIT | no |
| jpeg-js | 0.4.4 | BSD-3-Clause | no |
| segno (Python) | 1.6.6 | BSD-3-Clause | no |
| Pillow (Python) | 13.0.0 | MIT-CMU | no |
| numpy (Python) | 2.5.5 | BSD-3-Clause AND 0BSD AND MIT AND Zlib AND CC0-1.0 | no |

Unchanged: vite 8.4.2, typescript 6.0.3, vitest 5.1.2, @playwright/test 1.66.0, @axe-core/playwright 4.14.1, eslint 10.17.0, lucide 1.91.0, IBM Plex Sans 5.3.1, IBM Plex Mono 5.3.2. tldts is not installed yet.

## 11. Suggested commit message
`feat: step 02 QR decoding in a worker, fixtures and upload/drop/paste`
