import type { DecodedCode } from './decode/types.ts';
import { type Explanation, explainPayload } from './explain/explain.ts';
import { LINK_NOTES } from './explain/link-notes.ts';
import { parsePayload } from './payload/classify.ts';
import type { PayloadFlag } from './payload/flags.ts';
import type { PayloadType } from './payload/types.ts';
import { assessCode, assessScan } from './rules/engine.ts';
import type { Assessment, ScanAssessment } from './rules/types.ts';
import { analyseLinks } from './url/analyse-payload.ts';
import type { UrlAnalysis } from './url/facts.ts';
import { brandName } from './url/lookalike.ts';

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

/** What we know about one code, before the rules decide what it means. */
export interface AnalysedCode {
  code: DecodedCode;
  type: PayloadType;
  flags: PayloadFlag[];
  explanation: Explanation;
  /** The code itself is a web link. */
  isLink: boolean;
  links: LinkReport[];
}

/** Everything the page shows about one code. Plain data, because it travels from the worker. */
export interface CodeReport extends AnalysedCode {
  assessment: Assessment;
}

/** Everything about one photo. */
export interface ScanReport {
  codes: CodeReport[];
  scan: ScanAssessment;
}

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

/** Reads, explains, analyses and rates one code. Never throws and never opens anything. */
export function reportCode(code: DecodedCode): CodeReport {
  const payload = parsePayload(code);
  const analysed: AnalysedCode = {
    code,
    type: payload.type,
    flags: payload.flags,
    explanation: explainPayload(payload),
    isLink: payload.type === 'url',
    links: analyseLinks(payload).map(reportLink),
  };
  return { ...analysed, assessment: assessCode(analysed) };
}

/** All codes of one photo, and what they mean together. */
export function reportScan(decoded: readonly DecodedCode[]): ScanReport {
  const codes = decoded.map(reportCode);
  return { codes, scan: assessScan(codes) };
}
