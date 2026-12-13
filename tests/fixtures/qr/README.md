# QR code test images

Made by `tools/fixtures/generate.py`. Do not edit them by hand: change the generator and run `npm run fixtures`. All contents are fake.

| Group      | What it tests                                                             |
| ---------- | ------------------------------------------------------------------------- |
| `clean`    | Small and large versions, all error correction levels                     |
| `payload`  | One code for every type of content, with the exact text                   |
| `binary`   | Bytes that are not UTF-8: real data, and text in the old Latin-1 encoding |
| `geometry` | Rotated, tilted and mirrored codes                                        |
| `quality`  | Blur, low contrast, uneven light, noise, JPEG, tiny and huge images       |
| `inverted` | Light code on a dark background                                           |
| `damaged`  | 10% covered (must work) and half covered (must find nothing)              |
| `multiple` | Two and three codes, and a sticker on top of another code                 |
| `not-qr`   | No QR code. The decoder must find nothing                                 |

`expected.json` has one entry for each image:

- `expect`: `decode` (must be read), `best-effort` (may be missed, but never read wrong) or `none`.
- `codes`: the exact content. `bytesHex` is used when the content is not UTF-8.
- `pixelSha256`: hash of the RGBA pixels, not of the file, because file compression can differ between systems.
- `payloadType`: only for the group `payload`. The type that `parsePayload` must find.
