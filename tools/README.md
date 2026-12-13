# tools

- `fixtures/`: makes the QR code test images (Python). `npm run fixtures`, or `npm run fixtures -- --check` to compare only.
- `screenshots.spec.ts`: pictures for the design review. `npm run screenshots`.
- `rules/`: makes `data/rules.schema.json` from the flags and facts in the code. `npm run rules:schema`, or with `-- --check`.
- `eval/`: measures false alarms with a list of popular names. `npm run eval -- private/eval/top.txt`. Opens nothing.
- `unicode/`: makes `data/confusables.json`. `npm run confusables`, or with `-- --check`.
- `psl/`: shows how old the Public Suffix List is. `npm run psl:check`.

Later: header export.
