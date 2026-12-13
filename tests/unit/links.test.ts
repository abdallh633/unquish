import { describe, expect, it } from 'vitest';
import { findLinks } from '../../src/core/text/links.ts';
import { parseQuery, percentDecode } from '../../src/core/text/percent.ts';

const links = (text: string) => findLinks(text).map(({ link }) => link);

describe('findLinks', () => {
  it.each([
    ['See https://shop.example/menu.', ['https://shop.example/menu']],
    ['(https://shop.example/a_(b))', ['https://shop.example/a_(b)']],
    ['HTTPS://SHOP.EXAMPLE/A, then http://b.test', ['HTTPS://SHOP.EXAMPLE/A', 'http://b.test']],
    ['Pay here:https://pay.test/1!', ['https://pay.test/1']],
    ['<a href="https://a.test/x">', ['https://a.test/x']],
    ['Go to www.example.com today', ['www.example.com']],
    ['Menu: example.de/menu?x=1', ['example.de/menu?x=1']],
    ['example.com:8080/menu', ['example.com:8080/menu']],
    ['https://a.test/x,y;z', ['https://a.test/x,y;z']],
    ['https://пример.test/путь', ['https://пример.test/путь']],
  ])('finds the addresses in %j', (text, expected) => {
    expect(links(text)).toEqual(expected);
  });

  it.each([
    'e.g. this one',
    'Open 9.00-17.00',
    'main.py and read.me',
    'alex@example.com',
    'End of sentence.Next one',
    'http:// and https://',
    'v1.2.3',
    '...',
  ])('finds no address in %j', (text) => {
    expect(links(text)).toEqual([]);
  });

  it('says if the address has a scheme', () => {
    expect(findLinks('www.example.com https://a.test').map((l) => l.hasScheme)).toEqual([
      false,
      true,
    ]);
  });
});

describe('percentDecode and parseQuery', () => {
  it('decodes, and keeps broken parts', () => {
    expect(percentDecode('caf%C3%A9%20x %FF %zz')).toBe('café x %FF %zz');
  });

  it('keeps + and reads names without case', () => {
    expect(parseQuery('Body=a+b%26c&x&y=1=2')).toEqual([
      ['body', 'a+b&c'],
      ['x', ''],
      ['y', '1=2'],
    ]);
  });
});
