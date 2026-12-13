# src/core/payload

Parsers that turn decoded text into a typed payload. Pure code: no DOM, no network.

- `classify.ts`: `parsePayload()`, the order of the checks, one line per format
- `types.ts`: one type for each kind of content
- `flags.ts`: all neutral facts that a parser can report
- `found.ts`: collects links and flags while a parser runs
