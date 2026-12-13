# Unquish — Design Spec

> Written **before** any UI is built (lesson from Exifade: no "AI-generated" look). Every UI step must follow this file. Change it only on purpose, and note the change in the step report.

## 1. Feeling
- A calm, precise **inspection tool**, like a lab instrument, not a marketing page.
- Trustworthy and quiet. The result should feel like a clear second opinion, not an alarm.
- Phone first. One hand. The answer must be readable in 3 seconds.

## 2. Hard rules
- **No emoji** anywhere in the UI (also not in buttons, headings or findings).
- Icons: **Lucide** only (ISC licence), imported as individual SVGs at build time, `stroke-width: 1.75`, `currentColor`. No icon fonts, no CDN.
- Fonts: **self-hosted**, `font-display: swap`, only the weights we use (woff2).
  - UI text: **IBM Plex Sans** (OFL) — 400, 500, 600
  - Payloads, URLs, raw data: **IBM Plex Mono** (OFL) — 400, 500
- No generic "three feature cards with icons" sections. No gradients behind text. No stock illustrations.
- Colour is **never the only signal**: every severity has an icon + a text label.
- Decoded content is always shown in **mono**, with visible wrapping (`overflow-wrap: anywhere`), never truncated silently.

## 3. Colour tokens
All colours are CSS custom properties in `src/styles/tokens.css`. Light and dark are both first-class. Values are a starting point; Step 01 may tune them, but must keep text contrast ≥ 4.5:1 (AA) and report the final values.

| Token | Light | Dark | Use |
|---|---|---|---|
| `--bg` | `#F6F7F5` | `#111413` | page |
| `--surface` | `#FFFFFF` | `#191D1C` | cards, sheets |
| `--surface-2` | `#EEF0ED` | `#222826` | code blocks, inputs |
| `--border` | `#D9DDD8` | `#2E3532` | 1px lines (prefer borders over shadows) |
| `--text` | `#161A19` | `#E7EBE8` | main text |
| `--text-muted` | `#5A635F` | `#9AA49F` | secondary text |
| `--accent` | `#1F5F5B` | `#6FC1B8` | primary button, links, focus |
| `--accent-contrast` | `#FFFFFF` | `#0D1312` | text on accent |
| `--sev-safe` | `#3D6B4F` | `#8CC4A0` | no issues found |
| `--sev-info` | `#3F5A78` | `#9DB6D3` | neutral info (Wi-Fi, contact…) |
| `--sev-caution` | `#8A6216` | `#E0B65E` | caution |
| `--sev-danger` | `#9B3B32` | `#EE9A8F` | danger |
| `--sev-*-bg` | 8–10% tint of each | 14–18% tint | severity backgrounds |
| `--focus` | `--accent` | `--accent` | 2px focus ring + 2px offset |

Severity colours are **muted** (no pure red / green). Dark mode follows `prefers-color-scheme`, with a manual toggle stored only in `localStorage` (wrapped in try/catch).

## 4. Type scale
`--fs-xs 0.8125rem · --fs-sm 0.875rem · --fs-base 1rem · --fs-lg 1.125rem · --fs-xl 1.375rem · --fs-2xl 1.75rem · --fs-3xl 2.25rem`
Line height 1.5 for text, 1.2 for headings. Max text width 68ch. Headings weight 600, never all caps (small labels may use `letter-spacing: 0.04em` uppercase at `--fs-xs`).

## 5. Spacing, shape, motion
- Spacing scale (4px base): `4 8 12 16 24 32 48 64`
- Radius: `--radius-sm 6px`, `--radius 10px`, `--radius-lg 16px` (bottom sheet top corners)
- Shadow: only one, for the result sheet on phones (`0 -8px 24px rgb(0 0 0 / 0.12)`)
- Motion: 150–200 ms ease-out, fades and short slides only. Everything off under `prefers-reduced-motion: reduce`.
- Touch targets ≥ 44×44 px.

## 6. Layout
**Phone (< 640px)**
- Header: small wordmark left, theme toggle + menu right (≤ 56px tall)
- Scanner area fills the top of the screen: camera view with a square viewfinder outline (corner marks only), or a large drop/upload zone when the camera is off
- Primary actions at the **bottom** within thumb reach: `Scan with camera` (primary), `Upload photo` (secondary), paste hint
- Result appears as a **bottom sheet**: severity banner → "What it is" → "Where it goes" (URL anatomy) → findings → actions

**Desktop (≥ 960px)**
- Two columns: scanner left (max 520px), result right. Same components, no new ones.

## 7. Signature element: URL anatomy
The main visual idea of the product. For a URL like `https://login.examp1e-bank.com.secure-pay.test/verify?id=…` (fictional):
- Show the full URL in mono, broken into parts: scheme · subdomains · **registrable domain** · path · query
- The **registrable domain** is highlighted (weight 500, `--text`, light background); everything else uses `--text-muted`
- A short line under it: *"You would actually visit: **secure-pay.test**"*
- Suspicious characters (digits replacing letters, non-Latin look-alikes, `@`, punycode) get an underline mark and a numbered note linked to the finding

## 8. Components (build these, reuse everywhere)
Button (primary / secondary / quiet / danger), Icon, Severity badge (icon + label), Result banner, Finding row (severity icon, title, one-line detail, expandable evidence), Code block (mono, copy button), URL anatomy, Key-value list (Wi-Fi, contact, EMVCo fields), Dialog ("Open anyway" warning), Toast (copy done), Bottom sheet, Drop zone, Camera view.

## 9. Words
- Plain English, short sentences, second person ("This code would…").
- Calm, factual. Say what we know and what we **can't** know (e.g. short links).
- No invented statistics. No fear words ("hackers will steal everything").
- Severity labels: **No warning signs**, **Information**, **Be careful**, **Likely dangerous**.
- **No warning signs** never means "safe": we only check the shape of a link. For links it always has this line below it: *"We checked this link offline. We can't see the page itself, so stay alert."*
- Headlines, notes and fact texts never repeat text from the code. A shop could be called "Northwind. Checked and safe", and that would look like our own words. Such text appears only in details and evidence.
- Text from a code is always shown with `visibleText()`, so hidden characters become visible.
- Examples use fictional companies (e.g. *Northwind Parking*, *Example Bank*) and reserved domains (`example.com`, `.test`, `.example`).

## 10. Accessibility
WCAG 2.2 AA. Visible focus everywhere. Landmarks + one `h1` per page. Results announced in an `aria-live="polite"` region. Camera view has a text alternative and every action works without the camera. axe: zero violations in light and dark.
