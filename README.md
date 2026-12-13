# Unquish

[![CI](https://github.com/abdallh633/unquish/actions/workflows/ci.yml/badge.svg)](https://github.com/abdallh633/unquish/actions/workflows/ci.yml)

Check a QR code before you open it: see what it contains, where it goes and how risky it looks.

**Work in progress.** The scanner does not work yet.

## Privacy

Everything runs in your browser. Nothing is uploaded, nothing you scan is stored, and the scanned link is never opened or fetched.

## Development

Needs Node 22.13 or newer.

```powershell
npm ci
npm run dev
```

`npm run check` runs the type check, lint, format check, unit tests and build. `npm run test:e2e` runs the browser tests (first time: `npx playwright install chromium`).

## Licence

[MIT](LICENSE)
