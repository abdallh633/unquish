import { describe, expect, it } from 'vitest';
import { analyseUnicode, toVisibleSegments } from '../../src/core/text/unicode.ts';

describe('analyseUnicode', () => {
  it.each([
    0x202a, 0x202b, 0x202c, 0x202d, 0x202e, 0x2066, 0x2067, 0x2068, 0x2069, 0x200e, 0x200f, 0x61c,
  ])('finds the direction character %i', (code) => {
    const char = String.fromCodePoint(code);
    expect(analyseUnicode(`a${char}b`)).toMatchObject({ bidi: [{ index: 1 }], invisible: [] });
    expect(analyseUnicode(char).bidi[0]?.name).not.toMatch(/CHARACTER/);
  });

  it.each([
    0x200b, 0x200c, 0x200d, 0x2060, 0xfeff, 0xad, 0xfe01, 0xfe0f, 0xe0001, 0xe0041, 0xe0100,
  ])('finds the invisible character %i', (code) => {
    expect(analyseUnicode(`a${String.fromCodePoint(code)}b`)).toMatchObject({
      bidi: [],
      invisible: [{ index: 1 }],
      control: [],
    });
  });

  it.each([0x00, 0x08, 0x0b, 0x1b, 0x7f, 0x85, 0x9f, 0x2028, 0xd800])(
    'finds the control character %i',
    (code) => {
      expect(analyseUnicode(`a${String.fromCodePoint(code)}b`).control).toHaveLength(1);
    },
  );

  it.each([
    'tab\tand\r\nline break',
    'Привет, 世界! مرحبا',
    'naïve café',
    '',
    // Emoji: heart, family, flag, skin colour, keycap.
    '\u2764\ufe0f \u{1f468}\u200d\u{1f469}\u200d\u{1f467} \u{1f1f2}\u{1f1fe} \u{1f44d}\u{1f3fd} 1\ufe0f\u20e3',
  ])('finds nothing in normal text: %j', (text) => {
    expect(analyseUnicode(text)).toEqual({ bidi: [], invisible: [], control: [] });
  });

  it('gives the position in the string, also after long characters', () => {
    expect(analyseUnicode('\u{1f600}\u202e').bidi).toEqual([
      { index: 2, codePoint: 'U+202E', name: 'RIGHT-TO-LEFT OVERRIDE' },
    ]);
  });
});

describe('toVisibleSegments', () => {
  it('shows the trick of a "Trojan Source" text', () => {
    expect(toVisibleSegments('https://\u202emoc.elpmaxe\u202c/\u200bpay')).toEqual([
      { kind: 'text', text: 'https://' },
      { kind: 'hidden', text: '⟨U+202E RIGHT-TO-LEFT OVERRIDE⟩', hidden: 'bidi' },
      { kind: 'text', text: 'moc.elpmaxe' },
      { kind: 'hidden', text: '⟨U+202C POP DIRECTIONAL FORMATTING⟩', hidden: 'bidi' },
      { kind: 'text', text: '/' },
      { kind: 'hidden', text: '⟨U+200B ZERO WIDTH SPACE⟩', hidden: 'invisible' },
      { kind: 'text', text: 'pay' },
    ]);
  });

  it('keeps normal text in one piece', () => {
    expect(toVisibleSegments('a\r\nb')).toEqual([{ kind: 'text', text: 'a\r\nb' }]);
    expect(toVisibleSegments('')).toEqual([]);
  });
});
