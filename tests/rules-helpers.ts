/** Invented codes and links for tests of the rules engine. They skip the parsers. */
import type { DecodedCode } from '../src/core/decode/types.ts';
import { type AnalysedCode, type LinkReport, reportLink } from '../src/core/report.ts';
import type { Corners } from '../src/core/rules/overlap.ts';
import { analyseUrl, type UrlAnalysis } from '../src/core/url/facts.ts';
import type { UrlFact } from '../src/core/url/url-facts.ts';

/** A square with its middle at the same place for every angle. */
export function square(left: number, top: number, size: number, degrees = 0): Corners {
  const middle = { x: left + size / 2, y: top + size / 2 };
  const radius = size / Math.SQRT2;
  const corner = (angle: number) => {
    const turn = ((angle + degrees) * Math.PI) / 180;
    return { x: middle.x + radius * Math.cos(turn), y: middle.y + radius * Math.sin(turn) };
  };
  return {
    topLeft: corner(225),
    topRight: corner(315),
    bottomRight: corner(45),
    bottomLeft: corner(135),
  };
}

export function decoded(text: string, position = square(0, 0, 100)): DecodedCode {
  const bytes = new TextEncoder().encode(text);
  return { text, bytes, isUtf8: true, isBinary: false, position, format: 'QRCode' };
}

interface LinkOptions {
  evidence?: UrlAnalysis['evidence'];
  nested?: LinkReport[];
  site?: string;
}

export function fakeLink(facts: UrlFact[], options: LinkOptions = {}): LinkReport {
  const { evidence = {}, nested = [], site = 'northwind.test' } = options;
  const report = reportLink(analyseUrl(`https://${site}/`));
  return { ...report, nested, analysis: { ...report.analysis, facts, evidence } };
}

type CodeOptions = Partial<Pick<AnalysedCode, 'type' | 'flags' | 'links'>> & {
  text?: string;
  position?: Corners;
};

export function fakeCode(options: CodeOptions = {}): AnalysedCode {
  const { type = 'url', flags = [], links = [], text = '', position } = options;
  return {
    code: decoded(text, position),
    type,
    flags,
    isLink: type === 'url',
    links,
    explanation: {
      typeLabel: '',
      headline: '',
      whatHappens: '',
      details: [],
      notes: [],
      rawIsSecret: false,
    },
  };
}
