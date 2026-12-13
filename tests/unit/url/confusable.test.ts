import { describe, expect, it } from 'vitest';
import {
  confusableChars,
  isWholeScriptConfusable,
  restrictionLevel,
  scriptsOf,
  skeleton,
} from '../../../src/core/url/confusable.ts';
import { parseLink } from '../../../src/core/url/model.ts';

describe('skeleton', () => {
  it.each([
    ['аррӏе', 'apple'],
    ['nоrthwind', 'northwind'],
    ['nοrthwind', 'northwind'],
    ['n0rthwind', 'northwind'],
    ['modern', 'rnodern'],
  ])('%s looks like %s', (a, b) => {
    expect(skeleton(a)).toBe(skeleton(b));
  });

  it('keeps accents, so that ü and u stay different', () => {
    expect(skeleton('bücher')).not.toBe(skeleton('bucher'));
  });
});

describe('restrictionLevel', () => {
  it.each([
    ['northwind-24', 'ascii'],
    // Honest domains in one alphabet.
    ['bücher', 'single-script'],
    ['łódź', 'single-script'],
    ['пример', 'single-script'],
    ['παράδειγμα', 'single-script'],
    ['مثال', 'single-script'],
    ['דוגמה', 'single-script'],
    ['ตัวอย่าง', 'single-script'],
    ['उदाहरण', 'single-script'],
    ['例え', 'single-script'],
    ['ラーメン屋さん', 'single-script'],
    ['예시', 'single-script'],
    // Digits and '-' fit to every alphabet.
    ['пример-24', 'single-script'],
    ['例え24', 'single-script'],
    ['cafe日本', 'highly-restrictive'],
    ['kタワー', 'highly-restrictive'],
    ['nоrthwind', 'mixed'],
    ['nοrthwind', 'mixed'],
    ['приmер', 'mixed'],
    ['пριмер', 'mixed'],
    ['cafeไทย', 'mixed'],
  ])('%s is %s', (label, level) => {
    expect(restrictionLevel(label)).toBe(level);
  });

  it('names the scripts', () => {
    expect(scriptsOf('nоrthwind-1')).toEqual(['Latin', 'Cyrillic']);
    expect(scriptsOf('24')).toEqual([]);
  });
});

describe('isWholeScriptConfusable', () => {
  it.each(['аррӏе', 'ѕсоре', 'раура', 'οινοι'])('%s: yes', (label) => {
    expect(isWholeScriptConfusable(label)).toBe(true);
  });

  it.each(['apple', 'пример', 'bücher', 'nоrthwind', '日本', 'مثال', '24', 'παράδειγμα'])(
    '%s: no',
    (label) => {
      expect(isWholeScriptConfusable(label)).toBe(false);
    },
  );
});

describe('confusableChars', () => {
  it('gives the positions', () => {
    expect(confusableChars('nоrthwіnd')).toEqual([
      { index: 1, char: 'о', looksLike: 'o' },
      { index: 6, char: 'і', looksLike: 'i' },
    ]);
  });

  it('never reports ASCII characters', () => {
    expect(confusableChars('modern-0123456789-l')).toEqual([]);
  });
});

describe('what the browser does with special letters', () => {
  it('changes full-width letters to normal ones', () => {
    expect(parseLink('https://ｎｏｒｔｈｗｉｎｄ.test/')).toMatchObject({
      hostWritten: 'ｎｏｒｔｈｗｉｎｄ.test',
      hostAscii: 'northwind.test',
    });
  });

  it('refuses to mix right-to-left and Latin letters in one label', () => {
    expect(parseLink('https://aהb.test/').href).toBeNull();
  });
});
