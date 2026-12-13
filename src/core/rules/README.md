# src/core/rules

Turns the neutral flags and facts into a verdict. Pure code, runs in the worker.

- `types.ts`: the shapes of rules, findings and verdicts
- `atoms.ts`: every flag, fact and type that a rule can ask for
- `rules.ts`: loads `data/rules.json`
- `engine.ts`: `assessCode()` for one code, `assessScan()` for all codes in one photo
- `overlap.ts`: how far two codes are from each other

A new flag or fact needs a rule, or a reason in `ignored`. Then run `npm run rules:schema`.
