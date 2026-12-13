# Step 01 — Foundation & design system

> **For Claude Code.** Do **only** this step. Work in the order a → b → c → d and run the checks after each part. If the chat gets long, stop after a **finished** part, write the report with "⚠️ Partly complete", and say which parts are done.

## Goal
Create the empty-but-solid base of **Unquish**: tooling, project rules, docs, single-source config files, the design system (tokens, fonts, icons), an app shell page in light + dark, and CI with a Playwright guard. **No QR or analysis features yet.**

## Context
- Read first: `docs/PROJECT_PLAN.md`, `docs/DESIGN.md`, `docs/build-log/reports/REPORT_TEMPLATE.md` (already in the repo).
- Owner: Mohamed. Windows 11, PowerShell, Node 26, npm 11, Python 3.12. English is not his first language → write docs and reports in simple English.
- Repo: `C:\Users\abdal\Documents\unquish`, GitHub `abdallh633/unquish` (public), branch `main`.
- **Reuse patterns** from the previous project at `C:\Users\abdal\Documents\metascrub` (Exifade, JavaScript): CI workflow, `site.config.js`, `csp.config.js`, the Playwright guard that fails on any external request or CSP violation, design tokens. **Read them, then write TypeScript versions that fit this project.** Do not copy whole files blindly, and do not change anything in the `metascrub` folder.
- This project uses **TypeScript (strict)**, Vite, vanilla DOM (no React/Vue).

## Rules for this step
- Check the **current** version and licence of every package you add (`npm view <pkg> version license`). Use only permissive licences (MIT, ISC, Apache-2.0, BSD, OFL for fonts). List them in the report.
- Nothing may load from another origin at runtime (no CDN, no Google Fonts, no analytics).
- Never use `innerHTML` / `outerHTML` / `insertAdjacentHTML` with dynamic data. (Static SVG icon strings inlined at build time are OK.)
- Do not create anything on Cloudflare in this step. No deploy job yet.

---

## Part a — Repo + tooling
1. Run `git status`. The repo should only contain `docs/` from the owner. If there are other uncommitted changes, **stop and report**.
2. `package.json` (`"private": true`, `"type": "module"`, `"engines": {"node": ">=22"}`), with scripts:
   `dev`, `build`, `preview`, `typecheck` (`tsc --noEmit`), `lint`, `format`, `format:check`, `test` (Vitest run), `test:watch`, `test:e2e` (Playwright), `check` (= typecheck + lint + format:check + test + build).
3. Vite + TypeScript: `tsconfig.json` with `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `noImplicitOverride`; Vite multi-page ready (`build.rollupOptions.input`).
4. ESLint (flat config, `typescript-eslint`), Prettier. Add an ESLint rule (e.g. `no-restricted-properties` / `no-restricted-syntax`) that **errors** on `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `document.write`, and `eval`/`new Function`.
5. Vitest with one smoke test, and a folder structure from `PROJECT_PLAN.md` §2 (empty folders get a short `README.md`, not `.gitkeep`).
6. Files: `.editorconfig`, `.gitattributes` (`* text=auto eol=lf`), `.nvmrc`, `LICENSE` (MIT, "Abdellah Mohamed").
7. **`.gitignore` from the start**, including: `node_modules/`, `dist/`, `coverage/`, `test-results/`, `playwright-report/`, `.env*`, `.wrangler/`, `*.local.*`, and the private notes folders **`private/`** and **`notes/`**. Add a test (`tests/unit/gitignore.test.ts`) that runs `git check-ignore private/x.md notes/x.md .env` and fails if any of them is not ignored.

**Checks:** `npm run typecheck`, `npm run lint`, `npm test`.

## Part b — Project rules and docs
1. **`CLAUDE.md`** (Claude Code reads it automatically). Short and strict. Must include:
   - What Unquish is (2 lines) and the privacy promise: local only, never upload, never store, **never fetch the scanned URL**, no runtime third-party requests.
   - Workflow: one step at a time; `git status` first and stop if the previous step isn't committed; do only the current step; write `docs/build-log/reports/STEP_XX_REPORT.md` from the template; give a commit message; do not start the next step; split big steps into parts.
   - Single sources of truth: `site.config.ts`, `csp.config.ts`, `data/rules.json` + schema, `docs/DESIGN.md`.
   - Code rules: `src/core` is pure (no DOM, no network); decoded text is untrusted (no `innerHTML`, use `textContent`); no emoji in UI; Lucide icons only; self-hosted fonts; fictional brands in examples/tests (real brands only as the thing being detected); no invented statistics in content.
   - Quality: `npm run check` and `npm run test:e2e` must pass before the report; check package versions and licences instead of guessing; test in a real browser (Playwright Chromium), not only in Node.
   - Secrets: never ask the owner to paste tokens/secrets into a chat; they are added in the GitHub UI by the owner.
   - Windows notes: commands must work in PowerShell; use cross-platform npm scripts (no `rm -rf`, no `&&`-only bash tricks).
2. **`docs/PROGRESS.md`**: a table of the 11 steps from `PROJECT_PLAN.md` (step, status, date, report link), Step 01 marked done at the end of this step.
3. `README.md`: short placeholder (name, one-line description, "work in progress", privacy promise, licence). No badges that call external services except the GitHub Actions badge.
4. Do **not** edit `PROJECT_PLAN.md` or `DESIGN.md` except to fix a clear mistake; list any change under "Deviations".

## Part c — Config + design system + app shell
1. **`site.config.ts`**: `name: 'Unquish'`, `slug: 'unquish'`, `url: 'https://unquish.pages.dev'`, `repo: 'https://github.com/abdallh633/unquish'`, `tagline`, `description`. Every other file reads the name/URL from here (HTML via a small Vite plugin or `transformIndexHtml`).
2. **`csp.config.ts`**: exports the CSP as structured data + a function that serialises it, plus the other security headers. Starting policy (production):
   ```
   default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self';
   img-src 'self' blob:; font-src 'self'; connect-src 'self'; worker-src 'self';
   media-src 'self' blob:; manifest-src 'self'; base-uri 'none'; form-action 'none';
   frame-ancestors 'none'; object-src 'none'; require-trusted-types-for 'script';
   trusted-types 'none'; upgrade-insecure-requests
   ```
   Other headers (exported now, used in Step 07): `Permissions-Policy` with **`camera=(self)`** and everything else we don't need disabled (`microphone=(), geolocation=(), payment=(), usb=()`…), `Referrer-Policy: no-referrer`, `X-Content-Type-Options: nosniff`, `Cross-Origin-Opener-Policy: same-origin`, `Cross-Origin-Resource-Policy: same-origin`, `Strict-Transport-Security: max-age=63072000; includeSubDomains`, `NEL: {"max_age":0}`.
   Unit tests: the serialised CSP contains no `'unsafe-inline'`, no `'unsafe-eval'`, no `*`, no `http:`; camera is `(self)`; `NEL` max_age is 0.
   The preview server (`vite preview`) must send these headers (Vite `preview.headers`) so e2e tests run with the real CSP. If Vite **dev** needs a looser policy, keep dev separate and document it. If `upgrade-insecure-requests` or Trusted Types break the local `http://localhost` preview, find the real cause first; only if it's a localhost-only problem, leave that one directive out of the **preview** headers (never out of production) and document it.
3. **Design tokens** in `src/styles/tokens.css` exactly from `DESIGN.md` §3–§5 (light + dark via `prefers-color-scheme` and a `data-theme` attribute). Check AA contrast for all text/background pairs with a small unit test (compute contrast ratio from the token values) and report the final colours.
4. **Fonts**: IBM Plex Sans (400/500/600) and IBM Plex Mono (400/500), self-hosted woff2 (e.g. from `@fontsource/ibm-plex-sans` / `@fontsource/ibm-plex-mono`, check licence = OFL). Latin subset only if possible to keep it small.
5. **Icons**: Lucide, imported per icon at build time (e.g. `lucide` or `lucide-static`; check which works best with no `innerHTML` and Trusted Types — e.g. create SVG elements with DOM APIs, or inline static SVG in HTML at build time). Make one `icon(name)` helper.
6. **App shell** `index.html` + `src/main.ts`: header (wordmark text "Unquish", theme toggle with Lucide sun/moon, accessible name), main area with a placeholder scanner panel following `DESIGN.md` §6 (viewfinder outline, buttons "Scan with camera" and "Upload photo" **disabled** with a "Coming soon" note), footer (privacy line + GitHub link from `site.config.ts`). Phone-first, desktop two-column skeleton. One `h1`. No emoji.
7. A tiny `/styleguide.html` page (not linked in nav, `noindex`) that shows every token, both fonts, buttons, severity badges (icon + label) in light and dark. This is how the owner reviews the design.

**Checks:** `npm run check`, then open `npm run preview` and look at both pages yourself in light + dark.

## Part d — Playwright + CI
1. Playwright (Chromium; add WebKit/Firefox only if quick and stable) running against `vite preview` (real CSP headers).
2. **Guard fixture** (port the idea from Exifade): every test fails if the page makes **any request to another origin**, if a **CSP violation** happens (`securitypolicyviolation` listener + console), or on any uncaught page error / console error.
   Add one **self-test** that proves the guard works (e.g. a test page or route injection that tries an external request and is expected to be caught).
3. Tests: shell page loads, has one `h1`, theme toggle switches `data-theme` and persists; axe-core (`@axe-core/playwright`) shows **zero violations in light and dark** on `/` and `/styleguide.html`; response headers from preview include the CSP from `csp.config.ts`.
4. Screenshots: save phone (390×844) and desktop (1280×800) screenshots of `/` and `/styleguide.html` in light + dark to `docs/screenshots/step-01/` (script `npm run screenshots`, like Exifade's). Commit them so the owner can review the design on GitHub.
5. **GitHub Actions** `.github/workflows/ci.yml`: on push + PR to `main`; Node from `.nvmrc`; `npm ci`; `npm run check`; install Playwright Chromium; `npm run test:e2e`; upload Playwright report on failure. Pin actions to major versions. `permissions: contents: read`. No deploy job yet.
6. Add `.github/dependabot.yml` (npm + github-actions, weekly).

**Checks:** `npm run check` and `npm run test:e2e` pass locally.

---

## Acceptance criteria
1. `git status` was checked at the start.
2. `npm run check` passes (typecheck, lint, format, unit tests, build) with zero errors.
3. `npm run test:e2e` passes, including the guard self-test and axe (0 violations) in light + dark.
4. ESLint errors on `innerHTML`/`outerHTML`/`insertAdjacentHTML`/`document.write`/`eval` (proved by a lint test or a fixture file excluded from the build).
5. `private/`, `notes/` and `.env` are git-ignored (unit test proves it).
6. `CLAUDE.md`, `docs/PROGRESS.md`, `README.md` exist and follow Part b.
7. `site.config.ts` is the only place with the name/URL; `csp.config.ts` is the only place with the CSP/headers; `vite preview` sends them.
8. CSP has no `unsafe-inline`/`unsafe-eval`; `Permissions-Policy` has `camera=(self)`; `NEL` max_age 0 (unit tests).
9. Fonts and icons are self-hosted; the built site makes **zero** requests to other origins (guard).
10. No emoji in any HTML/TS/CSS file under `src/` or the HTML pages (add a small test that scans for emoji code points).
11. Token contrast test passes (AA ≥ 4.5:1 for text).
12. Screenshots exist in `docs/screenshots/step-01/`.
13. `.github/workflows/ci.yml` exists; the report tells the owner how to check it's green after pushing.
14. Report written to `docs/build-log/reports/STEP_01_REPORT.md` using the template, with **section 0 (manual steps)** filled in, and exact package versions + licences.
15. The next step was **not** started.

## Report: extra things to include
- The exact exported names/signatures of `site.config.ts`, `csp.config.ts`, the `icon()` helper and the Playwright guard fixture (Step 02 will use them).
- Final token colour values if you changed any, and the contrast results.
- Anything from the Exifade repo you reused and how you changed it.

## Commit message
`chore: step 01 foundation, design system, CI and Playwright guard`
