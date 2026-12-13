import { decode } from 'punycode/punycode.es6.js';

export interface UnicodeLabel {
  text: string;
  /** False for an 'xn--' label that no browser would make. It is then shown as it is. */
  valid: boolean;
}

/** The browser's form of one label, or null. */
function asciiLabel(label: string): string | null {
  try {
    return new URL(`https://${label}.test/`).hostname.slice(0, -'.test'.length);
  } catch {
    return null;
  }
}

/** Decodes one 'xn--' label. Labels without 'xn--' come back unchanged. */
export function decodeLabel(label: string): UnicodeLabel {
  if (!label.startsWith('xn--')) return { text: label, valid: true };
  try {
    const text = decode(label.slice(4));
    // Some engines accept a broken label without checking it, so we encode it again and compare.
    if (text !== '' && /[^\0-\x7f]/.test(text) && asciiLabel(text) === label) {
      return { text, valid: true };
    }
  } catch {
    // Not valid punycode.
  }
  return { text: label, valid: false };
}

export const hostToUnicode = (host: string) =>
  host
    .split('.')
    .map((label) => decodeLabel(label).text)
    .join('.');
