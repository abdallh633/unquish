import type { DecodedCode } from './decode/types.ts';
import { type Explanation, explainPayload } from './explain/explain.ts';
import { LINK_NOTES } from './explain/link-notes.ts';
import { parsePayload } from './payload/classify.ts';
import { analyseLinks } from './url/analyse-payload.ts';
import type { UrlAnalysis } from './url/facts.ts';
import { BRANDS } from './url/lookalike.ts';

export interface LinkReport {
  /** As written in the code. */
  link: string;
  /** The site that would really open, or null. */
  visit: string | null;
  /** Plain-English facts. Only our own words and brand names from our own list. */
  notes: string[];
  analysis: UrlAnalysis;
  nested: LinkReport[];
}

/** Everything the page shows about one code. Plain data, because it travels from the worker. */
export interface CodeReport {
  code: DecodedCode;
  explanation: Explanation;
  /** The code itself is a web link. */
  isLink: boolean;
  links: LinkReport[];
}

const brandName = (id: string) => BRANDS.find((brand) => brand.id === id)?.name ?? id;

export function reportLink(analysis: UrlAnalysis): LinkReport {
  return {
    link: analysis.link.input,
    visit: analysis.visitDisplay,
    notes: analysis.facts.map((fact) => {
      const names = new Set(
        analysis.brands.filter((match) => match.fact === fact).map(({ brand }) => brandName(brand)),
      );
      return names.size === 0
        ? LINK_NOTES[fact]
        : `${LINK_NOTES[fact]} Brand: ${[...names].join(', ')}.`;
    }),
    analysis,
    nested: analysis.nested.map(reportLink),
  };
}

/** Reads, explains and analyses one code. Never throws and never opens anything. */
export function reportCode(code: DecodedCode): CodeReport {
  const payload = parsePayload(code);
  return {
    code,
    explanation: explainPayload(payload),
    isLink: payload.type === 'url',
    links: analyseLinks(payload).map(reportLink),
  };
}
