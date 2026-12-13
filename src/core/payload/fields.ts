/**
 * Reads 'KEY:value;KEY:value;;', the form that Wi-Fi, MECARD, MATMSG and MEBKM codes share.
 * A backslash keeps the next character as it is: 'Caf\;e' is 'Caf;e'.
 */

export interface Field {
  key: string;
  /** As written, with the backslashes. */
  raw: string;
  value: string;
}

export const unescape = (text: string) => text.replace(/\\(.)/gsu, '$1');

/** Splits at a character, but not where a backslash stands in front of it. */
export function splitUnescaped(text: string, separator: string): string[] {
  const parts: string[] = [];
  let start = 0;
  for (let i = 0; i < text.length; i++) {
    const char = text.charAt(i);
    if (char === '\\') i++;
    else if (char === separator) {
      parts.push(text.slice(start, i));
      start = i + 1;
    }
  }
  parts.push(text.slice(start));
  return parts;
}

export interface Fields {
  all: Field[];
  /** The first value of a key, or null when it is missing or empty. */
  first: (key: string) => string | null;
  /** Every value that is not empty. */
  values: (key: string) => string[];
  /** A part has no 'KEY:' in front, or the end is missing. */
  malformed: boolean;
}

export function readFields(text: string): Fields {
  const parts = splitUnescaped(text, ';');
  // The text must end with ';', so there is nothing after the last one.
  let malformed = parts.length === 1 || parts.at(-1)?.trim() !== '';
  const all: Field[] = [];
  for (const part of parts) {
    if (part.trim() === '') continue;
    const colon = part.indexOf(':');
    if (colon < 1) {
      malformed = true;
      continue;
    }
    const raw = part.slice(colon + 1);
    all.push({ key: part.slice(0, colon).trim().toUpperCase(), raw, value: unescape(raw) });
  }
  const values = (key: string) =>
    all.filter((field) => field.key === key && field.value !== '').map(({ value }) => value);
  return { all, values, first: (key) => values(key)[0] ?? null, malformed };
}
