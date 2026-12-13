import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseTokens, type TokenMap } from '../../src/ui/tokens.ts';

const tokens = parseTokens(readFileSync('src/styles/tokens.css', 'utf8'));

function luminance(hex: string): number {
  if (!/^#[0-9a-f]{6}$/.test(hex)) throw new Error(`Not a 6-digit colour: ${hex}`);
  const channel = (start: number) => {
    const value = parseInt(hex.slice(start, start + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
}

function contrast(map: TokenMap, text: string, background: string): number {
  const a = luminance(map[text] ?? '');
  const b = luminance(map[background] ?? '');
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

const severities = ['safe', 'info', 'caution', 'danger'].map((level) => `--sev-${level}`);
const pages = ['--bg', '--surface', '--surface-2'];

const pairs: [string, string][] = [
  ...['--text', '--text-muted', '--accent', ...severities].flatMap((text) =>
    pages.map((background): [string, string] => [text, background]),
  ),
  ...severities.flatMap((severity) =>
    [severity, '--text', '--text-muted'].map((text): [string, string] => [text, `${severity}-bg`]),
  ),
  ['--accent-contrast', '--accent'],
];

describe.each(['light', 'dark'] as const)('%s theme has AA text contrast', (theme) => {
  it.each(pairs)('%s on %s', (text, background) => {
    expect(contrast(tokens[theme], text, background)).toBeGreaterThanOrEqual(4.5);
  });
});

it('uses the right contrast formula', () => {
  expect(contrast({ a: '#000000', b: '#ffffff' }, 'a', 'b')).toBeCloseTo(21);
});

it('has the same dark colours with and without JavaScript', () => {
  expect(tokens.systemDark).toEqual(tokens.dark);
  expect(Object.keys(tokens.light)).toEqual(Object.keys(tokens.dark));
});
