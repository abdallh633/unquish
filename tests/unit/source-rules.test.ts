import { globSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { fillPlaceholders } from '../../html.config.ts';
import { site } from '../../site.config.ts';

const files = [
  ...globSync('src/**/*.{ts,css}'),
  ...globSync('guides/**/*.html'),
  ...globSync('*.html'),
  ...globSync('public/**/*.{js,svg,html,json,webmanifest}'),
];

// Pictographs, minus the few text symbols that Unicode also counts as one.
const EMOJI = /(?![©®™\u2194-\u2199])\p{Extended_Pictographic}/u;

describe('source files', () => {
  it('finds the files', () => {
    expect(files.length).toBeGreaterThan(8);
  });

  it.each(files)('%s has no emoji', (file) => {
    expect(readFileSync(file, 'utf8')).not.toMatch(EMOJI);
  });

  it.each([...files, 'vite.config.ts', 'html.config.ts', 'csp.config.ts'])(
    '%s takes the name and URL from site.config.ts',
    (file) => {
      expect(readFileSync(file, 'utf8').toLowerCase()).not.toContain(site.slug);
    },
  );

  it('recognises an emoji', () => {
    expect('\u{1f512}').toMatch(EMOJI);
    expect('⚠️').toMatch(EMOJI);
    expect('© 2026 #1').not.toMatch(EMOJI);
  });
});

describe('HTML placeholders', () => {
  it('fills in site values and icons', () => {
    expect(fillPlaceholders('<h1>{{site.name}}</h1>')).toBe(`<h1>${site.name}</h1>`);
    expect(fillPlaceholders('{{icon:camera}}')).toMatch(/^<svg class="icon".*<path d=".*<\/svg>$/);
  });

  it.each(['{{site.nope}}', '{{icon:nope}}', '{{nope}}'])('fails the build on %s', (html) => {
    expect(() => fillPlaceholders(html)).toThrow(/Unknown/);
  });
});
