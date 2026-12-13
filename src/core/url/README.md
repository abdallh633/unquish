# src/core/url

Finds out where a link really goes, offline. Pure code: no DOM, no network. A link is never opened and no name is looked up.

- `model.ts`: `parseLink()`, reads a link like a browser
- `psl.ts`: the Public Suffix List · `host.ts`: `xn--` labels
- `confusable.ts`: look-alike letters and mixed alphabets (UTS #39)
- `lookalike.ts`: `matchBrands()`, compares with `data/brands.json` · `words.ts`: bait words and city words
- `services.ts`: shorteners, QR services, hosting, government endings, downloads
- `nested.ts`: links inside links · `anatomy.ts`: the parts of a link, with marks
- `facts.ts`: `analyseUrl()` puts everything together · `url-facts.ts`: all facts
- `analyse-payload.ts`: `analyseLinks()` for all links of a code
