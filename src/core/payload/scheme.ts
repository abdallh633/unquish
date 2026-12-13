/**
 * Reads the scheme of a link the way a browser does (WHATWG URL standard). A phone would open
 * ' JaVa\n\tScRiPt:alert(1)' as 'javascript:alert(1)', so we must see the same.
 */

export interface SchemeText {
  /** Lower case, without ':'. */
  scheme: string;
  /** Everything after the ':'. */
  rest: string;
  /** The link after the cleaning that a browser does. */
  clean: string;
  /** The raw text has tabs, line breaks or control characters that a browser takes out. */
  obfuscated: boolean;
}

const isC0OrSpace = (char: string) => char <= ' ';

/** Cuts C0 controls and spaces at both ends and removes every tab and line break. */
export function cleanUrlText(raw: string): string {
  let start = 0;
  let end = raw.length;
  while (start < end && isC0OrSpace(raw.charAt(start))) start++;
  while (end > start && isC0OrSpace(raw.charAt(end - 1))) end--;
  return raw.slice(start, end).replace(/[\t\n\r]/g, '');
}

export function splitScheme(raw: string): SchemeText | null {
  const clean = cleanUrlText(raw);
  const scheme = /^[a-z][a-z0-9+.-]*(?=:)/i.exec(clean)?.[0];
  if (scheme === undefined) return null;
  return {
    scheme: scheme.toLowerCase(),
    rest: clean.slice(scheme.length + 1),
    clean,
    // A space or line break around the link is a normal mistake and hides nothing.
    obfuscated: raw.trim() !== clean,
  };
}
