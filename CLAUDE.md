# CLAUDE.md — Unquish project rules

> Claude Code reads this file automatically. Follow it in every session. Use simple English in docs and reports.

## What this is

**Unquish** is a website that checks a QR code before you open it. It shows what the code contains, explains it in plain English and rates the risk.

**Privacy promise (never break it):** everything runs in the browser. Never upload anything. Never store what was scanned. **Never fetch the scanned URL.** No requests to other origins at runtime: no CDN, no Google Fonts, no analytics.

## Workflow

1. Run `git status` first. If the previous step is not committed, **stop and tell the owner**.
2. Read `docs/PROJECT_PLAN.md`, `docs/DESIGN.md`, `docs/PROGRESS.md`, the latest report and the current step file in `docs/build-log/steps/`.
3. Do **only** the current step. Split big steps into parts and run the checks after each part. If the chat gets long, stop after a finished part and report "Partly complete".
4. Update `docs/PROGRESS.md` and write `docs/build-log/reports/STEP_XX_REPORT.md` from `REPORT_TEMPLATE.md`. Be honest about anything unfinished or changed.
5. Give the owner a commit message. Do not commit unless they ask. Do not start the next step.

If a step file is wrong or impossible, stop and explain. Do not change the plan silently.

## Single sources of truth

| File                                         | Owns                                             |
| -------------------------------------------- | ------------------------------------------------ |
| `site.config.ts`                             | Name, URL, repo, tagline, description            |
| `csp.config.ts`                              | CSP and all other security headers               |
| `data/rules.json` + `data/rules.schema.json` | Risk rules                                       |
| `docs/DESIGN.md`                             | Design. `src/styles/tokens.css` holds its values |

HTML pages use `{{site.name}}` and `{{icon:camera}}` placeholders, filled in by `html.config.ts`.

## Code rules

- TypeScript strict, vanilla DOM, no UI framework.
- `src/core/**` is pure: no DOM, no network, no storage, no hidden clock. ESLint checks this.
- Decoded text is **attacker-controlled**. Never `innerHTML` or similar, never `eval`. Use `textContent` and DOM methods. Show it in mono, never cut it off silently.
- Text from a code is always shown with `visibleText()` from `src/ui/result-view.ts`.
- Headlines, notes and fact texts never repeat text from the code. A shop could be called "Northwind. Checked and safe", and that would look like our own words. Such text appears only in details, in the mono font or with a label.
- The CSP is strict. No inline scripts, no `<style>`, no `style="…"` attributes. Loosen a directive only for a proven need, and write down why in the report.
- Only `src/ui/trusted-types.ts` may create Trusted Types policies or workers. Never add `createHTML`/`createScript`.
- No emoji in the UI. Icons are Lucide only, through `icon()` in `src/ui/icons.ts`. Fonts are self-hosted.
- Examples and tests use fictional companies and reserved domains (`example.com`, `.test`, `.example`). Real brands appear only as the thing being detected.
- No invented statistics in any text.
- Comments explain why, not what.

## Quality

- `npm run check` and `npm run test:e2e` must pass before the report is written.
- Test in a real browser (Playwright Chromium), not only in Node. Import `test` from `tests/e2e/fixtures.ts`, so the guard runs in every test.
- Check package versions and licences with `npm view`. Do not guess. Shipped code: MIT, ISC, Apache-2.0, BSD, OFL. Exception: unmodified data files under MPL-2.0 (the Public Suffix List inside tldts) with a source notice. Dev-only tools may be MPL-2.0. Anything else: ask first.

## Secrets

Never ask the owner to paste a token or secret into a chat. The owner adds secrets in the GitHub UI.

## Windows

The owner uses Windows 11 and PowerShell. Commands you give them must work there. npm scripts must be cross-platform: no `rm -rf`, no bash-only syntax.
