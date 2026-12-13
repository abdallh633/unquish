/**
 * Finds characters that a person cannot see, or that change the order of the text on screen.
 * They can make a link or a sentence look different from what it really is.
 */

export type HiddenKind = 'bidi' | 'invisible' | 'control';

export interface HiddenCharacter {
  /** Position in the text, in UTF-16 units. */
  index: number;
  /** For example 'U+202E'. */
  codePoint: string;
  name: string;
}

export type UnicodeReport = Record<HiddenKind, HiddenCharacter[]>;

export type VisibleSegment =
  | { kind: 'text'; text: string }
  /** `text` is a marker such as '⟨U+202E RIGHT-TO-LEFT OVERRIDE⟩'. */
  | { kind: 'hidden'; text: string; hidden: HiddenKind };

const NAMES: Record<number, string> = {
  0x00: 'NULL',
  0x1b: 'ESCAPE',
  0x7f: 'DELETE',
  0xad: 'SOFT HYPHEN',
  0x61c: 'ARABIC LETTER MARK',
  0x200b: 'ZERO WIDTH SPACE',
  0x200c: 'ZERO WIDTH NON-JOINER',
  0x200d: 'ZERO WIDTH JOINER',
  0x200e: 'LEFT-TO-RIGHT MARK',
  0x200f: 'RIGHT-TO-LEFT MARK',
  0x2028: 'LINE SEPARATOR',
  0x2029: 'PARAGRAPH SEPARATOR',
  0x202a: 'LEFT-TO-RIGHT EMBEDDING',
  0x202b: 'RIGHT-TO-LEFT EMBEDDING',
  0x202c: 'POP DIRECTIONAL FORMATTING',
  0x202d: 'LEFT-TO-RIGHT OVERRIDE',
  0x202e: 'RIGHT-TO-LEFT OVERRIDE',
  0x2060: 'WORD JOINER',
  0x2066: 'LEFT-TO-RIGHT ISOLATE',
  0x2067: 'RIGHT-TO-LEFT ISOLATE',
  0x2068: 'FIRST STRONG ISOLATE',
  0x2069: 'POP DIRECTIONAL ISOLATE',
  0x3164: 'HANGUL FILLER',
  0xfeff: 'ZERO WIDTH NO-BREAK SPACE',
};

const isBidi = (code: number) =>
  code === 0x61c ||
  code === 0x200e ||
  code === 0x200f ||
  (code >= 0x202a && code <= 0x202e) ||
  (code >= 0x2066 && code <= 0x2069);

const isLineBreakOrTab = (code: number) => code === 0x09 || code === 0x0a || code === 0x0d;

const isControl = (code: number) =>
  (code < 0x20 && !isLineBreakOrTab(code)) ||
  (code >= 0x7f && code <= 0x9f) ||
  code === 0x2028 ||
  code === 0x2029 ||
  // Half of a character pair. It cannot be shown.
  (code >= 0xd800 && code <= 0xdfff);

// Unicode's own list of characters that are normally not shown.
const IGNORABLE = /^\p{Default_Ignorable_Code_Point}$/u;
const isInvisible = (char: string, code: number) =>
  IGNORABLE.test(char) || (code >= 0xfff9 && code <= 0xfffb);

const isVariationSelector = (code: number) =>
  (code >= 0xfe00 && code <= 0xfe0f) || (code >= 0xe0100 && code <= 0xe01ef);

function nameOf(code: number, kind: HiddenKind): string {
  const name = NAMES[code];
  if (name) return name;
  if (isVariationSelector(code)) return 'VARIATION SELECTOR';
  if (code >= 0xe0000 && code <= 0xe007f) return 'TAG CHARACTER';
  return kind === 'control' ? 'CONTROL CHARACTER' : 'INVISIBLE CHARACTER';
}

const EMOJI = /^[\p{Extended_Pictographic}\p{Emoji_Modifier}\u{1f1e6}-\u{1f1ff}#*0-9]$/u;
const PICTOGRAPH = /^\p{Extended_Pictographic}$/u;

/** Normal emoji contain invisible characters: a "show as emoji" mark, and joiners for families. */
function isPartOfEmoji(chars: readonly string[], i: number): boolean {
  const before = chars[i - 1] ?? '';
  if (chars[i] === '️') return EMOJI.test(before);
  if (chars[i] !== '‍') return false;
  const previous = before === '️' ? (chars[i - 2] ?? '') : before;
  return EMOJI.test(previous) && PICTOGRAPH.test(chars[i + 1] ?? '');
}

function* hiddenCharacters(text: string) {
  const chars = Array.from(text);
  let index = 0;
  for (const [i, char] of chars.entries()) {
    const code = char.codePointAt(0) ?? 0;
    let kind: HiddenKind | null = null;
    if (isBidi(code)) kind = 'bidi';
    else if (isControl(code)) kind = 'control';
    else if (isInvisible(char, code) && !isPartOfEmoji(chars, i)) kind = 'invisible';
    if (kind) {
      const codePoint = `U+${code.toString(16).toUpperCase().padStart(4, '0')}`;
      yield { kind, length: char.length, index, codePoint, name: nameOf(code, kind) };
    }
    index += char.length;
  }
}

export function analyseUnicode(text: string): UnicodeReport {
  const report: UnicodeReport = { bidi: [], invisible: [], control: [] };
  for (const { kind, index, codePoint, name } of hiddenCharacters(text)) {
    report[kind].push({ index, codePoint, name });
  }
  return report;
}

/** Splits a text into normal parts and markers, so that the page can show every character. */
export function toVisibleSegments(text: string): VisibleSegment[] {
  const segments: VisibleSegment[] = [];
  let shown = 0;
  for (const { kind, index, length, codePoint, name } of hiddenCharacters(text)) {
    if (index > shown) segments.push({ kind: 'text', text: text.slice(shown, index) });
    segments.push({ kind: 'hidden', text: `⟨${codePoint} ${name}⟩`, hidden: kind });
    shown = index + length;
  }
  if (shown < text.length) segments.push({ kind: 'text', text: text.slice(shown) });
  return segments;
}
