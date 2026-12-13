# Unquish — Project Plan

> **Unquish** checks a QR code *before* you open it. Scan with the camera or upload / drop / paste a photo. Unquish shows what the code really contains, explains it in plain English, and rates the risk. Everything runs in the browser. Nothing is uploaded, nothing is stored, and the scanned link is **never** fetched.
>
> Working name was "QR Guard". The name lives in one place: `site.config.ts`.

---

## 1. Decisions (v1)

| Topic | Decision | Why |
|---|---|---|
| Name | **Unquish** (`unquish.pages.dev`, repo `abdallh633/unquish`) | Free on npm + PyPI, no product with this name found (checked 2026-12-13). Owner must confirm GitHub + pages.dev before Step 01. |
| Scope | **Web only** (no Python CLI in v1) | PhishLens already shows Python; this project shows web security. A CLI can be a later step. |
| Language | **TypeScript** (strict), vanilla DOM, no UI framework | Type-checked parsers; small bundle; Lighthouse-friendly. |
| Build / test | Vite, Vitest, fast-check (fuzz), Playwright, axe-core | Same quality bar as Exifade. |
| QR decoder | **Candidate: `zxing-wasm`** (MIT, actively maintained; 3.1.9 published 2026-12-11) in a Web Worker, optional native `BarcodeDetector` fast path | `jsQR` (last release 2021) and `qr-scanner` (last release 2022) look unmaintained. Step 02 must verify licence, version and multi-code / rotation support before using it. |
| Public Suffix List | **Candidate: `tldts`** (MIT, bundles the PSL, updated often) | Step 04 verifies, adds an update script + CI freshness check. |
| Network | **v1 is 100% offline.** CSP `connect-src 'self'` only. | Privacy promise; no URL expansion in v1. |
| Hosting | Cloudflare Pages via GitHub Actions `wrangler pages deploy` | Same as Exifade. |
| v1 extras | **Sticker check** (two codes in one photo → warning) | Cheap once multi-code decoding exists. "Create a safe QR" and "Share to the app" are later. |

## 2. Architecture

```
            ┌──────────── UI (src/ui) ────────────┐
 camera ──► │ camera.ts  upload/drop/paste.ts     │
            │        │ ImageData / ImageBitmap    │
            │        ▼                            │
            │  decoder client ──postMessage──► Web Worker (src/worker)
            │        ▲                         zxing-wasm (self-hosted .wasm)
            │        │ DecodedCode[] {text, bytes, corners}
            │        ▼                            │
            │  analyse(code) ─────────────────────┼──► core (pure TS, no DOM)
            │        ▼                            │      payload/  parse + classify
            │  result view + safe actions         │      url/      normalise, PSL, IDN,
            └─────────────────────────────────────┘                confusables, lookalike
                                                         rules/    rules.json + schema → score
                                                         explain/  plain-English text
```

**Rules for the code**
- `src/core/**` is **pure**: no DOM, no network, no `Date.now()` without injection. It runs in Node tests and in the worker.
- Decoded text is **attacker-controlled**. Never `innerHTML`; only `textContent` / DOM APIs. Trusted Types are enforced by the CSP.
- One source of truth: `site.config.ts` (name, URL, repo), `csp.config.ts` (CSP + headers), `data/rules.json` + `data/rules.schema.json` (rules), `data/brands.json` (impersonated brands, with source notes).

**Main data shapes (to be confirmed by the step reports)**
```ts
type PayloadType = 'url' | 'wifi' | 'email' | 'sms' | 'tel' | 'geo' | 'contact'
  | 'calendar' | 'otpauth' | 'crypto' | 'emvco' | 'app-link' | 'intent'
  | 'javascript' | 'data-uri' | 'text';

interface ParsedPayload { type: PayloadType; raw: string; fields: Record<string, string>; }
interface Finding { id: string; severity: 'info' | 'low' | 'medium' | 'high'; title: string; detail: string; evidence?: string; }
interface Analysis { payload: ParsedPayload; findings: Finding[]; score: number; level: 'safe' | 'caution' | 'danger' | 'info';
                     visit?: { registrableDomain: string; host: string; display: string } }
```

**Planned folder layout**
```
unquish/
├─ CLAUDE.md                 rules for Claude Code
├─ site.config.ts  csp.config.ts
├─ index.html  guides/…      pages (Vite multi-page)
├─ src/
│  ├─ core/ payload/ url/ rules/ explain/
│  ├─ worker/                decoder worker
│  ├─ ui/                    camera, upload, result view
│  └─ styles/                tokens.css, base.css
├─ data/                     rules.json, rules.schema.json, brands.json, confusables
├─ public/                   fonts, icons, _headers (generated), manifest
├─ tools/                    scripts (fixtures generator, header export, PSL check)
├─ tests/  unit/ fuzz/ fixtures/ e2e/
└─ docs/   PROJECT_PLAN.md PROGRESS.md DESIGN.md build-log/{steps,reports}
```

## 3. Steps

Each step ends with all checks green, a report, and a commit + push **before** the next step. Big steps are split into parts (a, b, c…).

| # | Step | What it builds | Main checks |
|---|---|---|---|
| 01 | **Foundation & design system** | Vite + TS strict, lint/format/typecheck, Vitest, `CLAUDE.md`, docs, `site.config.ts`, `csp.config.ts`, `.gitignore` with private notes, design tokens + self-hosted fonts + Lucide, app shell (light/dark), CI (lint, typecheck, test, build, Playwright guard + axe on the shell) | CI green, guard fails on any external request / CSP violation |
| 02 | **Fixtures + QR decoding (images)** | Deterministic Python fixture generator (pinned deps): clean, rotated, blurred, low-contrast, tiny, damaged, multi-code, non-QR images + `expected.json`; decoder worker with self-hosted wasm; decode from file / drop / paste (raw text shown) | Fixture tests in Node **and** in a real browser |
| 03 | **Payload parsers & explanations** | Classifier + parsers for every type (URL, Wi-Fi, mailto, SMS, tel, geo, vCard/MECARD, iCal, otpauth, crypto URIs, EMVCo TLV with CRC check, deep links, intent, javascript:, data:, text); plain-English text per type | Unit tests per type, fast-check fuzz (no throw, no hang) |
| 04 | **URL & domain analysis** | Normalising, registrable domain (PSL), punycode/IDN, mixed scripts, confusables (Unicode data, regeneration script), brand lookalikes (letter/number swaps, edit distance, bait words), shorteners, IP hosts, `@` userinfo, deep subdomains, long/encoded URLs, `http`, suspicious TLDs; "what you'd actually visit" | Table tests + fuzz; data files documented with sources |
| 05 | **Rules engine, score & findings** | `rules.json` + JSON Schema, scoring and levels, findings for every payload type, rules validated in CI | Schema test, golden tests on `expected.json` |
| 06 | **Result UI + safe actions** | Full upload/drop/paste flow, result card, URL anatomy view, findings list, Copy / Show full link / Open anyway (warning dialog, never auto-open), Wi-Fi details without connect, multi-code list + sticker warning | Playwright e2e (guard on), axe light + dark |
| 07 | **Deploy & security headers** | Cloudflare Pages project, `_headers` generated from `csp.config.ts` (CSP with Trusted Types, `Permissions-Policy: camera=(self)`, `NEL: {"max_age":0}`, HSTS…), deploy only after tests pass, live smoke test checks headers | Live site + header smoke test green |
| 08 | **Camera scanning** | `getUserMedia` (back camera, permission denied / no camera / iOS Safari handling), frames to worker, torch if supported, stop on hide / after scan; fake-camera `.y4m` e2e in CI | Fake-camera e2e + manual test on a real phone |
| 09 | **PWA & phone polish** | Manifest, service worker (offline, no runtime fetches beyond self), install prompt, one-hand layout, performance budget | Offline e2e, Lighthouse ≥ 95 |
| 10 | **Guide pages & SEO** | "What is quishing?", "How to spot a fake QR code", "Is it safe to scan QR codes on parking meters?", "What's inside a QR code?"; meta, sitemap, structured data; fictional brands only; no invented statistics | Link check, axe, Lighthouse |
| 11 | **Final quality pass & v1.0** | Extended fuzz, real-device test checklist, README with screenshots, SECURITY.md, threat model doc, release tag | Everything green, v1.0.0 tag |

**Later (not v1):** Create a safe QR · Web Share Target · optional opt-in URL expansion via your own Cloudflare Worker · small Python CLI.

## 4. Quality bar (all steps)
- Unit + fuzz tests for every parser; Playwright e2e with the external-request / CSP-violation guard
- axe: no violations in light and dark mode
- Lighthouse ≥ 95 in all categories
- Strict CSP + real security headers on Cloudflare Pages
- No emoji in the UI; Lucide icons; self-hosted fonts (see `docs/DESIGN.md`)
- Real brand names only as *the thing being detected*; examples use fictional companies
