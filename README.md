# Unquish

[![CI](https://github.com/abdallh633/unquish/actions/workflows/ci.yml/badge.svg)](https://github.com/abdallh633/unquish/actions/workflows/ci.yml)

Check a QR code before you open it: see what it contains, where it goes and how risky it looks.

**Work in progress.** It can read QR codes from a photo (upload, drag and drop, or paste) and explain what is in them: links, Wi-Fi, contacts, events, payments, login secrets and more. The risk check and camera scanning come later.

## Privacy

Everything runs in your browser. Nothing is uploaded, nothing you scan is stored, and the scanned link is never opened or fetched.

## Development

Needs Node 22.13 or newer.

```powershell
npm ci
npm run dev
```

`npm run check` runs the type check, lint, format check, unit tests and build. `npm run test:e2e` runs the browser tests (first time: `npx playwright install chromium`).

The QR test images are in `tests/fixtures/qr`. `npm run fixtures` makes them again (needs Python 3.12).

## Licence

[MIT](LICENSE)
