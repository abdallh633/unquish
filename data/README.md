# data

Every table has a JSON Schema next to it. `tests/unit/data.test.ts` checks the tables. `npm run rules:schema` makes the schema of `rules.json`, because it has the names of all flags and facts from the code.

| File                       | What                                                                                                            | Source                                                                                                                                                                                | Date                                        |
| -------------------------- | --------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------- |
| `iso4217.json`             | Currency numbers, codes and names                                                                               | ISO 4217 "List One" from SIX, the official publisher: <https://www.six-group.com/en/products-services/financial-information/market-reference-data/data-standards.html>                | List of 2026-09-17, read on 2026-12-13      |
| `mcc.json`                 | Common merchant category codes (ISO 18245). A small selection, not the full list                                | <https://github.com/greggles/mcc-codes> (Unlicense), field `edited_description`. 25 names were shortened or corrected by hand                                                         | Last changed 2024-08-16, read on 2026-12-13 |
| `iban-lengths.json`        | Length of an IBAN for each country in the SWIFT IBAN registry                                                   | The entries marked `IBANRegistry` in ibantools 4.5.4 (MIT): <https://github.com/Simplify/ibantools>                                                                                   | Version of 2026-04-10, read on 2026-12-13   |
| `schemes.json`             | Common app link schemes, with a neutral description                                                             | Written by hand for this project from the public link documentation of the apps. Not complete                                                                                         | 2026-12-13                                  |
| `confusables.json`         | 524 letters and signs that look like a–z, 0–9, `-` or `.`                                                       | Unicode 18.0.0: <https://www.unicode.org/Public/18.0.0/security/confusables.txt>, made by `npm run confusables` with a fixed checksum. [Unicode License v3](LICENSES/Unicode.txt)     | File of 2026-08-06                          |
| `shorteners.json`          | 246 link shorteners                                                                                             | MISP warning lists (CC0): <https://github.com/MISP/misp-warninglists/blob/main/lists/url-shortener/list.json>. Without `youtu.be` (always YouTube) and without the QR services below  | Version 20261014, read on 2026-12-13        |
| `redirect-services.json`   | 14 domains of services for QR codes with a changeable target                                                    | With a name: from the help pages of the service (see below). Without a name: from the MISP list above                                                                                 | 2026-12-13                                  |
| `free-hosting.json`        | Site builders, form builders, file shares, tunnels and IPFS gateways that are **not** in the Public Suffix List | By hand: big public services. IPFS gateways from <https://github.com/ipfs/public-gateway-checker>                                                                                     | 2026-12-13                                  |
| `download-extensions.json` | File endings of programs and settings files                                                                     | By hand: endings that a phone or computer can install or run                                                                                                                          | 2026-12-13                                  |
| `gov-suffixes.json`        | How to find government endings in the Public Suffix List                                                        | By hand. An ending counts if its first part is `gov`, `gob`, `gouv`, `govt`, `go`, `gub` or `gv`, and `gc.ca`. Not `go.it` (the Italian province Gorizia) and not `go.ci` (not clear) | 2026-12-13                                  |
| `gov-words.json`           | Words of city and government services                                                                           | By hand: the themes of parking, toll, tax and fine scams                                                                                                                              | 2026-12-13                                  |
| `bait-words.json`          | Words that are often added to a brand name                                                                      | By hand. Many are normal words, so they only count next to a brand name                                                                                                               | 2026-12-13                                  |
| `brands.json`              | 47 brands that are often imitated, with their official domains                                                  | See "Brands" below                                                                                                                                                                    | 2026-12-13                                  |
| `rules.json`               | What every flag and fact means: points, level and the text for people                                           | Written by hand for this project. Measured with test links and popular names, see the report of Step 05                                                                               | 2026-12-13                                  |

## Brands

Which brands (field `source`):

- `checkpoint-2026`: Check Point, Brand Phishing Reports [Q2 2026](https://blog.checkpoint.com/research/which-brands-are-impersonated-most-inside-the-q2-2026-brand-phishing-report/) and [Q3 2026](https://blog.checkpoint.com/security/inside-the-q3-2026-brand-phishing-report-microsoft-now-accounts-for-one-in-three-brand-impersonation/)
- `guardio-2026`: Guardio, [most imitated brands 2025 and 2026](https://guard.io/blog/microsoft-overtakes-facebook-as-most-imitated-brand-in-q4-2025-phishing-attacks)
- `cloudflare-2023`: Cloudflare, [50 most impersonated brands](https://blog.cloudflare.com/50-most-impersonated-brands-protect-phishing/), 2023-03-13
- `regional-malaysia`: chosen by hand for Malaysia: banks, post, toll and e-wallet, tax office
- `theme`: chosen by hand for delivery, toll, parking and tax messages

How each official domain was checked on 2026-12-13. One of these had to be true:

1. The certificate of the website names the company (for example `O=PayPal, Inc.`).
2. Wikidata (CC0) has it as the official website.
3. The company links to it, redirects to it, or names it in its own documentation (for example the Amazon seller pages, the Microsoft 365 address lists ([world](https://learn.microsoft.com/en-us/microsoft-365/enterprise/urls-and-ip-address-ranges), [China](https://learn.microsoft.com/en-us/microsoft-365/enterprise/urls-and-ip-address-ranges-21vianet), [US government](https://learn.microsoft.com/en-us/microsoft-365/enterprise/microsoft-365-u-s-government-gcc-high-endpoints)), the [Adobe network list](https://helpx.adobe.com/enterprise/kb/network-endpoints.html), and Google's [list of its search domains](https://www.google.com/supported_domains)).

A domain that is missing here is **not** a bad domain. The list cannot be complete.

## QR code services

[QR Code Generator](https://www.qr-code-generator.com/blog/making-short-urls-technical-qr-code-best-practices/) (`qrco.de`, [`l.ead.me`](https://support.qr-code-generator.com/hc/en-us/articles/7664232533133-Why-did-a-QR-Code-or-link-bring-me-to-the-Help-Center)) · [QR TIGER](https://www.qrcode-tiger.com/how-do-i-set-up-your-own-domain-to-a-dynamic-qr-code-generator-white-label) (`qr1.be`) · [QRCodeKIT](https://qrcodekit.com/help/what-is-the-short-url/) (`uqr.to`) · [Scanova](https://support.scanova.io/hc/en-us/articles/38649069650201-Custom-Short-URL) (`scnv.io`) · [GenQRCode](https://genqrcode.com/) (`genqrco.de`)

## Not in a file

The Public Suffix List comes with the package `tldts` (MIT, the list itself is MPL-2.0). `npm run psl:check` shows how old it is.
