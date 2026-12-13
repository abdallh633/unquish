# data

Every table has a JSON Schema next to it. `tests/unit/data.test.ts` checks the tables.

| File                | What                                                                             | Source                                                                                                                                                                 | Date                                        |
| ------------------- | -------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------- |
| `iso4217.json`      | Currency numbers, codes and names                                                | ISO 4217 "List One" from SIX, the official publisher: <https://www.six-group.com/en/products-services/financial-information/market-reference-data/data-standards.html> | List of 2026-09-17, read on 2026-12-13      |
| `mcc.json`          | Common merchant category codes (ISO 18245). A small selection, not the full list | <https://github.com/greggles/mcc-codes> (Unlicense), field `edited_description`. 25 names were shortened or corrected by hand                                          | Last changed 2024-08-16, read on 2026-12-13 |
| `iban-lengths.json` | Length of an IBAN for each country in the SWIFT IBAN registry                    | The entries marked `IBANRegistry` in ibantools 4.5.4 (MIT): <https://github.com/Simplify/ibantools>                                                                    | Version of 2026-04-10, read on 2026-12-13   |
| `schemes.json`      | Common app link schemes, with a neutral description                              | Written by hand for this project from the public link documentation of the apps. Not complete                                                                          | 2026-12-13                                  |

Later: `rules.json`, `rules.schema.json`, `brands.json` and the confusables data (Steps 04 and 05).
