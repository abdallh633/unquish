# Step 01 Report — Foundation & design system

> Written by Claude Code at the end of the step. The user gives this file to the planning assistant to get the next step.

## 0. Your manual steps (for Mohamed — do these first)

The project folder was made on your PC with `git init`, because the GitHub repo did not exist yet. So you connect it to GitHub now, instead of cloning.

1. **Create the GitHub repo.** github.com → **New repository** → name `unquish` → **Public** → do **not** add a README, .gitignore or licence → **Create repository**.
2. **Look at the design** in `docs\screenshots\step-01\`, or run `npm run preview` and open `http://localhost:4173/` and `http://localhost:4173/styleguide.html`. Write down anything you do not like.
3. **Commit and push** (PowerShell, in `C:\Users\abdal\Documents\unquish`):
   ```powershell
   git add -A
   git status          # no file from private\ or notes\ may be listed
   git commit -m "chore: step 01 foundation, design system, CI and Playwright guard"
   git remote add origin https://github.com/abdallh633/unquish.git
   git push -u origin main
   ```
4. **Check CI.** GitHub → **Actions** tab → the newest "CI" run must be green. If it is red, copy the error into the Claude Code chat.
5. **Reserve the Cloudflare name** (section A3 of `START_STEP_01.md`): create the Pages project `unquish` with a "Coming soon" page. On 2026-12-13 `unquish.pages.dev` did not load, so the name is probably free.

## 1. Status
- Overall: ✅ Complete (parts a, b, c, d). CI has not run on GitHub yet, because the repo does not exist yet.
- Date: 2026-12-13

## 2. What was built
- Tooling: Vite, TypeScript strict, ESLint (type-checked), Prettier, Vitest.
- ESLint rules that block HTML sinks and `eval`, and keep `src/core` free of DOM, storage, network and clock calls.
- `site.config.ts` and `csp.config.ts`. `vite preview` sends the real security headers.
- Design tokens (light + dark), self-hosted IBM Plex fonts, Lucide icons without `innerHTML`.
- Home page shell (phone and desktop) with a theme toggle, and `/styleguide.html`.
- Playwright guard, e2e tests, axe checks, screenshots, GitHub Actions CI, Dependabot.
- `CLAUDE.md`, `docs/PROGRESS.md`, `README.md`.

## 3. Files created or changed
| File | What it does |
|------|--------------|
| `site.config.ts` | Name, URL, repo, tagline, description |
| `csp.config.ts` | CSP and other security headers |
| `html.config.ts` | Vite plugin that fills the `{{…}}` placeholders in HTML pages |
| `vite.config.ts`, `tsconfig.json`, `eslint.config.js`, `.prettierrc.json`, `.prettierignore` | Build, types, lint, format |
| `playwright.config.ts`, `playwright.screenshots.config.ts` | Browser tests and screenshots |
| `index.html`, `src/main.ts` | Home page shell |
| `styleguide.html`, `src/styleguide.ts` | Style guide (noindex, not linked) |
| `src/styles/*.css` | `tokens`, `base`, `components`, `shell`, `styleguide` |
| `src/ui/icons.ts`, `dom.ts`, `severity.ts`, `theme.ts`, `tokens.ts` | Icons, element helper, severity badge, theme toggle, token reader |
| `public/theme-init.js`, `public/favicon.svg` | Sets the theme before the first paint; site icon |
| `tests/unit/*.test.ts` | gitignore, lint rules, CSP, tokens and contrast, emoji, site name |
| `tests/e2e/*.ts` | Guard fixture, guard self-tests, shell tests |
| `tools/screenshots.spec.ts` | `npm run screenshots` |
| `.github/workflows/ci.yml`, `.github/dependabot.yml` | CI and weekly updates |
| `CLAUDE.md`, `README.md`, `docs/PROGRESS.md`, `LICENSE` | Rules and docs |
| `.gitignore`, `.gitattributes`, `.editorconfig`, `.nvmrc` | Repo settings |
| `README.md` in the empty folders | Says which step fills the folder |

## 4. Acceptance criteria
- [x] 1. `git status` was checked at the start (new repo, only `docs/`, clean after the docs commit).
- [x] 2. `npm run check` passes with zero errors.
- [x] 3. `npm run test:e2e` passes, including the guard self-tests and axe (0 violations) in light + dark.
- [x] 4. ESLint errors on `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `document.write`, `eval`, `new Function` (`tests/unit/lint-rules.test.ts`).
- [x] 5. `private/`, `notes/` and `.env` are ignored (`tests/unit/gitignore.test.ts`).
- [x] 6. `CLAUDE.md`, `docs/PROGRESS.md` and `README.md` exist.
- [x] 7. Name/URL only in `site.config.ts` (a test checks the pages, `src/`, `public/` and the Vite/HTML/CSP configs; `package.json` and docs also contain the name). Headers only in `csp.config.ts`; an e2e test compares them with what preview sends.
- [x] 8. No `unsafe-inline`/`unsafe-eval`, `camera=(self)`, `NEL` max_age 0 (unit tests).
- [x] 9. Fonts and icons are self-hosted; zero requests to other origins (guard in every e2e test).
- [x] 10. No emoji (`tests/unit/source-rules.test.ts`).
- [x] 11. Contrast test passes (AA).
- [x] 12. Screenshots are in `docs/screenshots/step-01/` (8 files).
- [x] 13. `.github/workflows/ci.yml` exists. How to check it: section 0, point 4.
- [x] 14. This report.
- [x] 15. Step 02 was not started.

## 5. Test results
- Unit: 135 passed / 0 failed. There are no fuzz tests yet (Step 03).
- Typecheck: clean. Lint: clean. Format: clean. Build: OK.
- E2E: 16 passed / 0 failed (Chromium only). One of the 16 is a test that must fail: it proves that a problem seen by the guard really fails a test.
- `npm audit`: 0 vulnerabilities.

```
 Test Files  5 passed (5)
      Tests  135 passed (135)
✓ built
  16 passed (11.8s)
```

## 6. Deviations from the plan
1. **TypeScript 6.0.3, not 7.0.2.** `typescript-eslint` 8.75.0 only supports TypeScript below 6.1. Dependabot ignores newer versions until that changes.
2. **`@axe-core/playwright` is MPL-2.0**, which is not on the list of allowed licences. The step file asks for this package. It is only a test tool and is never shipped to visitors.
3. **`engines.node` is `>=22.13`**, not `>=22`, because ESLint 10 and Vitest 5 need at least that (22.13 and 22.12).
4. **`build.rolldownOptions`** instead of `rollupOptions`: Vite 8 renamed it.
5. **Repo made with `git init`**, not `git clone`, because the GitHub repo did not exist. Claude Code made the first commit (docs only), with the owner's approval. The git name and no-reply email are the same as in the Exifade repo, set for this repo only.
6. **Extra file `html.config.ts`**: the HTML plugin that the step asked for.
7. **No menu button and no paste hint yet.** `DESIGN.md` §6 shows both, but there is nothing to put in the menu and pasting does not work yet.
8. **Copy button, toast, dialog and the other components of `DESIGN.md` §8** are not built. This step only asked for buttons and severity badges.

`PROJECT_PLAN.md` and `DESIGN.md` were not changed.

## 7. Important decisions and details for the next step

### The CSP will block the decoder worker (Step 02 must change it)
`require-trusted-types-for 'script'` with `trusted-types 'none'` blocks `new Worker(url)` and `navigator.serviceWorker.register(url)`. This was tested in Chromium with the real headers: both throw a `TypeError`.

Suggested fix in Step 02: replace `'none'` with one named policy (for example `trusted-types worker-url`), whose `createScriptURL` only accepts our own worker file and throws on anything else. Keep `createHTML` and `createScript` undefined, so HTML strings stay blocked. Step 09 can use the same policy for the service worker.

### Exports
```ts
// site.config.ts
export const site: { name; slug; url; repo; tagline; description }   // `url` has no slash at the end
export type SiteConfig

// csp.config.ts
export type CspDirectives = Readonly<Record<string, readonly string[]>>
export const cspDirectives: CspDirectives
export function serializeCsp(directives?: CspDirectives): string
export const permissionsPolicy: string
export const securityHeaders: Readonly<Record<string, string>>       // all headers, also the CSP

// html.config.ts
export function fillPlaceholders(html: string): string   // {{site.name}} {{icon:camera}} {{token:dark:--bg}}
export function htmlPlugin(): Plugin                     // an unknown placeholder fails the build

// src/ui/icons.ts: add new Lucide icons to `iconNodes`
export const iconNodes; export type IconName
export const isIconName: (name: string) => name is IconName
export function iconAttributes(size?: number)
export function icon(name: IconName, size = 20): SVGSVGElement

// src/ui/dom.ts: strings become text nodes
export function el(tag, className = '', ...children: (Node | string)[]): HTMLElement

// src/ui/severity.ts
export type SeverityLevel = 'safe' | 'info' | 'caution' | 'danger'
export const severityLevels: Record<SeverityLevel, { label; icon }>
export function severityBadge(level: SeverityLevel): HTMLSpanElement

// src/ui/theme.ts
export function initThemeToggle(button: HTMLButtonElement): void

// tests/e2e/fixtures.ts: always import `test` and `expect` from here
export const test        // adds the automatic `guard` fixture
export interface Guard { readonly problems: readonly string[]; expectProblems(): void }
export function expectAccessible(page: Page): Promise<void>   // axe, zero violations
```

### Other details
- A new HTML page must be added to `build.rolldownOptions.input` in `vite.config.ts`.
- `build.assetsInlineLimit` is 0, because the CSP does not allow `data:` URLs.
- `vite dev` sends no security headers (hot reload needs inline styles). Always test with `npm run test:e2e` or `npm run preview`.
- `upgrade-insecure-requests` and Trusted Types work on `http://localhost` in Chromium, so preview sends the full production policy.
- E2E tests use port 4183 and never reuse a running server, so they cannot test the Exifade site or an old build by mistake.
- Theme: `data-theme` on `<html>` is always `light` or `dark`. The `localStorage` key `theme` only exists while the choice differs from the device setting.
- For new screenshots, change `FOLDER` in `tools/screenshots.spec.ts`.

### Final colours
All base colours are exactly the ones in `DESIGN.md`. Only the severity backgrounds were calculated (9% tint in light, 16% in dark, on `--surface`):

| Token | Light | Dark |
|---|---|---|
| `--sev-safe-bg` | `#EEF2EF` | `#2B3831` |
| `--sev-info-bg` | `#EEF0F3` | `#2E3539` |
| `--sev-caution-bg` | `#F4F1EA` | `#393527` |
| `--sev-danger-bg` | `#F6EDED` | `#3B312E` |

Lowest contrast of each text colour (AA needs 4.5):

| Text colour | Light | Dark | Checked on |
|---|---|---|---|
| `--text` | 15.32 | 12.47 | page, surface, surface-2 |
| `--text-muted` | 5.39 | 4.78 | same + severity backgrounds |
| `--accent` | 6.44 | 7.14 | page, surface, surface-2 |
| `--accent-contrast` | 7.38 | 8.93 | accent |
| `--sev-safe` | 5.37 | 6.14 | page, surfaces, own background |
| `--sev-info` | 6.22 | 5.98 | same |
| `--sev-caution` | 4.77 | 6.44 | same |
| `--sev-danger` | 5.96 | 5.80 | same |

The unit test also checks `--text` on the severity backgrounds.

### Reused from Exifade (nothing was changed there)
- Guard fixture: same idea. New: it watches the whole browser context (new tabs, workers, WebSockets), and it has self-tests.
- CSP: now structured data instead of a list of strings, sent by preview as real headers instead of a `<meta>` tag.
- `theme-init.js` + toggle: same idea, with two states instead of three.
- Lucide icons with `createElementNS`, the ESLint HTML-sink rule, `.editorconfig`, `LICENSE`, and the CI and screenshot setup.

## 8. Known issues / TODO
- The worker and the CSP: see section 7. **Step 02 must handle this first.**
- CI has not run yet. The first push will show if it is green.
- Tests run in Chromium only. Safari and Firefox are not tested yet.
- The fonts contain Latin letters only. Other alphabets use the device's fonts. Step 04 (look-alike characters) should check how mixed alphabets look in the mono font.
- Without JavaScript the colours follow the device, but the theme button is empty and does nothing.

## 9. Current project tree
```
unquish/
├─ .github/  dependabot.yml  workflows/ci.yml
├─ CLAUDE.md  README.md  LICENSE
├─ site.config.ts  csp.config.ts  html.config.ts  vite.config.ts
├─ playwright.config.ts  playwright.screenshots.config.ts
├─ eslint.config.js  tsconfig.json  package.json  package-lock.json
├─ index.html  styleguide.html
├─ data/                  (README only)
├─ docs/
│  ├─ DESIGN.md  PROGRESS.md  PROJECT_PLAN.md
│  ├─ build-log/  reports/  steps/
│  └─ screenshots/step-01/
├─ guides/                (README only)
├─ public/  favicon.svg  theme-init.js
├─ src/
│  ├─ main.ts  styleguide.ts
│  ├─ core/  explain/  payload/  rules/  url/   (READMEs only)
│  ├─ styles/  base  components  shell  styleguide  tokens
│  ├─ ui/  dom  icons  severity  theme  tokens
│  └─ worker/             (README only)
├─ tests/
│  ├─ e2e/  fixtures.ts  guard.spec.ts  shell.spec.ts
│  ├─ fixtures/  fuzz/    (READMEs only)
│  └─ unit/  csp  gitignore  lint-rules  source-rules  tokens
└─ tools/  screenshots.spec.ts
```

## 10. Versions
Node 26.14.0 · npm 11.21.3 · Python 3.12.10 (not used yet)

| Package | Version | Licence | Shipped to visitors |
|---|---|---|---|
| lucide | 1.91.0 | ISC | yes |
| @fontsource/ibm-plex-sans | 5.3.1 | OFL-1.1 | yes |
| @fontsource/ibm-plex-mono | 5.3.2 | OFL-1.1 | yes |
| vite | 8.4.2 | MIT | no |
| typescript | 6.0.3 | Apache-2.0 | no |
| vitest | 5.1.2 | MIT | no |
| @playwright/test | 1.66.0 | Apache-2.0 | no |
| @axe-core/playwright | 4.14.1 | MPL-2.0 | no |
| eslint | 10.17.0 | MIT | no |
| @eslint/js | 10.0.1 | MIT | no |
| typescript-eslint | 8.75.0 | MIT | no |
| eslint-config-prettier | 10.2.0 | MIT | no |
| prettier | 3.10.2 | MIT | no |
| globals | 17.15.0 | MIT | no |
| @types/node | 26.6.12 | MIT | no |

fast-check, zxing-wasm and tldts are not installed yet.

## 11. Suggested commit message
`chore: step 01 foundation, design system, CI and Playwright guard`
