/** Reads the line format that vCard (RFC 6350, 2426 and version 2.1) and iCalendar (RFC 5545) share. */

export interface ContentLine {
  /** Upper case, without a group: 'item1.URL' is 'URL'. */
  name: string;
  /** Names in upper case. */
  params: Map<string, string>;
  /** As written, but unfolded and with quoted-printable decoded. */
  value: string;
}

/** '\n' is a line break here, and '\,' '\;' '\\' are the plain characters. */
export const unescapeText = (text: string) =>
  text.replace(/\\(.)/gsu, (_, char: string) => (char === 'n' || char === 'N' ? '\n' : char));

/** Splits 'TEL;TYPE="a:b";CELL:+1555' at the first ':' and at every ';' outside of quotes. */
function splitLine(line: string): { head: string[]; value: string } | null {
  const head: string[] = [];
  let quoted = false;
  let start = 0;
  for (let i = 0; i < line.length; i++) {
    const char = line.charAt(i);
    if (char === '"') quoted = !quoted;
    else if (!quoted && (char === ';' || char === ':')) {
      head.push(line.slice(start, i));
      start = i + 1;
      if (char === ':') return { head, value: line.slice(start) };
    }
  }
  return null;
}

function parseParam(text: string): [string, string] {
  const equals = text.indexOf('=');
  if (equals >= 0) {
    return [text.slice(0, equals).trim().toUpperCase(), text.slice(equals + 1).replaceAll('"', '')];
  }
  // Version 2.1 allows only the value: 'TEL;CELL' or 'NOTE;QUOTED-PRINTABLE'.
  return [/^(?:quoted-printable|base64)$/i.test(text) ? 'ENCODING' : 'TYPE', text];
}

const isQuotedPrintable = (params: Map<string, string>) =>
  params.get('ENCODING')?.toUpperCase() === 'QUOTED-PRINTABLE';

function decodeQuotedPrintable(text: string, charset: string): string {
  let decoder: TextDecoder;
  try {
    decoder = new TextDecoder(charset);
  } catch {
    decoder = new TextDecoder();
  }
  return text.replace(/(?:=[0-9a-f]{2})+/gi, (part) =>
    decoder.decode(Uint8Array.from(part.slice(1).split('='), (hex) => parseInt(hex, 16))),
  );
}

export function parseContentLines(text: string): { lines: ContentLine[]; malformed: boolean } {
  // A line that starts with a space continues the line before it.
  const rows = text.replace(/(?:\r\n|\r|\n)[ \t]/g, '').split(/\r\n|\r|\n/);
  const lines: ContentLine[] = [];
  let malformed = false;
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i] ?? '';
    if (row.trim() === '') continue;
    const parts = splitLine(row);
    if (!parts) {
      malformed = true;
      continue;
    }
    const [name = '', ...rest] = parts.head;
    const params = new Map(rest.map(parseParam));
    let value = parts.value;
    if (isQuotedPrintable(params)) {
      // Here a '=' at the end continues the line.
      const pieces = [value];
      while (pieces.at(-1)?.endsWith('=') && i + 1 < rows.length) pieces.push(rows[++i] ?? '');
      value = pieces.map((piece) => piece.replace(/=$/, '')).join('');
      value = decodeQuotedPrintable(value, params.get('CHARSET') ?? 'utf-8');
    }
    lines.push({
      name: name
        .slice(name.lastIndexOf('.') + 1)
        .trim()
        .toUpperCase(),
      params,
      value,
    });
  }
  return { lines, malformed };
}

/** The size of a base64 text after decoding. */
export const base64Bytes = (text: string) =>
  Math.floor((text.replace(/[^a-z0-9+/]/gi, '').length * 3) / 4);
