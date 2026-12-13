import { describe, expect, it } from 'vitest';
import { parsePayload } from '../../../src/core/payload/classify.ts';
import { parse, parseAs } from './parse.ts';

describe('web links', () => {
  it('reads a normal link', () => {
    expect(parse('https://shop.example/menu')).toEqual({
      type: 'url',
      scheme: 'https',
      href: 'https://shop.example/menu',
      host: 'shop.example',
      raw: 'https://shop.example/menu',
      links: ['https://shop.example/menu'],
      flags: [],
      unicode: { bidi: [], invisible: [], control: [] },
    });
  });

  it.each([
    ['HTTP://EXAMPLE.COM', 'http://example.com/'],
    ['https:example.com', 'https://example.com/'],
    ['https:\\\\example.com\\a', 'https://example.com/a'],
    ['https://bank.example@evil.test/', 'https://bank.example@evil.test/'],
    ['URL:https://example.com/', 'https://example.com/'],
    ['\ufeffhttps://example.com/', 'https://example.com/'],
    [' https://example.com/ \r\n', 'https://example.com/'],
  ])('reads %j like a browser', (text, href) => {
    const url = parseAs('url', text);
    expect(url.href).toBe(href);
    expect(url.flags).not.toContain('scheme.obfuscated');
  });

  it('marks a link that no browser can open', () => {
    expect(parseAs('url', 'https://exa mple/')).toMatchObject({
      href: null,
      host: null,
      flags: ['parse.malformed'],
    });
  });

  it('keeps both readings of a link with a text behind it', () => {
    const url = parseAs('url', 'https://a.test/x\nOpen 9-17');
    expect(url.links).toEqual(['https://a.test/xOpen 9-17', 'https://a.test/x']);
    expect(url.flags).toEqual(['scheme.obfuscated']);
  });
});

describe('links that run code or open files', () => {
  it.each(['  JaVa\n\tScRiPt:alert(1)', '\u0001javascript:alert(1)', 'java\r\nscript:alert(1)'])(
    'sees through %j',
    (text) => {
      const payload = parseAs('javascript', text);
      expect(payload.code).toBe('alert(1)');
      expect(payload.flags).toContain('scheme.obfuscated');
    },
  );

  it('decodes the code like a browser and finds links in it', () => {
    const payload = parseAs('javascript', "javascript:location='https%3A%2F%2Fevil.test'");
    expect(payload.code).toBe("location='https://evil.test'");
    expect(payload.links).toEqual(['https://evil.test']);
    expect(payload.flags).toEqual(['text.contains-link']);
  });

  it.each([
    'vbscript:x',
    'file:///C:/a.txt',
    'blob:https://a.test/1',
    'filesystem:x',
    'about:blank',
  ])('%s is a dangerous scheme', (text) => {
    expect(parseAs('dangerous-scheme', text).scheme).toBe(text.split(':')[0]);
  });

  it('finds the page inside view-source:', () => {
    expect(parseAs('dangerous-scheme', 'view-source:https://a.test/').links).toEqual([
      'https://a.test/',
    ]);
  });
});

describe('data:', () => {
  it('reads type, size and links, also in base64', () => {
    const page = '<meta http-equiv=refresh content="0;url=https://evil.test/a">';
    expect(parse(`data:text/html;charset=utf-8;base64,${btoa(page)}`)).toMatchObject({
      type: 'data-uri',
      mediaType: 'text/html',
      base64: true,
      bytes: page.length,
      links: ['https://evil.test/a'],
      flags: ['text.contains-link', 'data.active-content'],
    });
    expect(parse('data:,a%20é')).toMatchObject({ mediaType: 'text/plain', bytes: 4, flags: [] });
  });

  it.each(['data:image/png', 'data:text/plain;base64,%%%'])('marks %s as malformed', (text) => {
    expect(parseAs('data-uri', text).flags).toEqual(['parse.malformed']);
  });

  it.each([
    ['text/html', true],
    ['TEXT/HTML;charset=utf-8', true],
    ['image/svg+xml', true],
    ['application/xhtml+xml', true],
    ['text/xml', true],
    ['text/javascript', true],
    ['application/x-javascript', true],
    ['text/vbscript', true],
    ['text/plain', false],
    ['image/png', false],
    ['application/json', false],
    ['', false],
  ])('knows if %j can run code: %s', (mediaType, active) => {
    const { flags } = parse(`data:${mediaType},x`);
    expect(flags.includes('data.active-content')).toBe(active);
  });
});

describe('intent:', () => {
  it('reads all fields and the fallback link', () => {
    const text =
      'intent://pay/1?a=b#Intent;scheme=https;package=com.example.app;action=a.VIEW;' +
      'component=com.example.app/.Main;S.browser_fallback_url=https%3A%2F%2Fevil.test%2Fx;i.n=3;end';
    expect(parse(text)).toMatchObject({
      type: 'intent',
      scheme: 'https',
      target: '//pay/1?a=b',
      package: 'com.example.app',
      action: 'a.VIEW',
      component: 'com.example.app/.Main',
      extras: [
        { name: 'browser_fallback_url', value: 'https://evil.test/x' },
        { name: 'n', value: '3' },
      ],
      fallbackUrl: 'https://evil.test/x',
      links: ['https://pay/1?a=b', 'https://evil.test/x'],
      flags: ['intent.fallback-url'],
    });
  });

  it('marks an intent without its fields', () => {
    expect(parseAs('intent', 'intent://scan/').flags).toEqual(['parse.malformed']);
  });
});

describe('app links', () => {
  it('names known apps', () => {
    const link = 'whatsapp://send?phone=15550100&text=Pay%20at%20https%3A%2F%2Fa.test%2F1';
    expect(parse(link)).toMatchObject({
      type: 'app-link',
      app: 'WhatsApp',
      links: ['https://a.test/1'],
      flags: ['text.contains-link'],
    });
  });

  it('accepts unknown apps, and takes no package name for a link', () => {
    expect(parse('exampleapp://open?id=com.example.app')).toMatchObject({
      type: 'app-link',
      scheme: 'exampleapp',
      app: null,
      links: [],
    });
    expect(parse('otherapp:open').type).toBe('app-link');
  });

  it('keeps a web link with its own question mark in one piece', () => {
    expect(parse('microsoft-edge:https://a.test/?u=1&v=2').links).toEqual([
      'https://a.test/?u=1&v=2',
    ]);
  });
});

describe('plain text', () => {
  it.each([
    'Table 7. Ask our staff.',
    'Note: closed on Monday',
    'Opening hours:\n9-17',
    'Tel: see below',
    'Data: 12 January, 9.00',
    'Line: 5',
    'constructor:',
    '',
  ])('%j is text without links', (text) => {
    expect(parse(text)).toMatchObject({ type: 'text', links: [], flags: [] });
  });

  it('finds links in text', () => {
    expect(parse('Menu https://a.test/1 or www.example.com')).toMatchObject({
      type: 'text',
      links: ['https://a.test/1', 'www.example.com'],
      flags: ['text.contains-link', 'text.schemeless-link'],
    });
    expect(parse('example.com:8080/menu')).toMatchObject({
      type: 'text',
      links: ['example.com:8080/menu'],
    });
  });
});

describe('limits', () => {
  it('never parses binary data', () => {
    const bytes = new Uint8Array([0, 255, 1]);
    expect(parsePayload({ text: 'javascript:alert(1)', bytes, isBinary: true })).toMatchObject({
      type: 'binary',
      bytes: 3,
      links: [],
      flags: [],
    });
  });

  it('does not parse a text that is longer than any QR code', () => {
    const text = `https://a.test/${'x'.repeat(8192)}`;
    expect(parse(text)).toMatchObject({ type: 'text', raw: text, flags: ['parse.too-long'] });
  });

  it('flags hidden characters in any type', () => {
    expect(parse('https://a.test/\u202ex\u200b\u0000y').flags).toEqual([
      'unicode.bidi',
      'unicode.invisible',
      'unicode.control',
    ]);
  });
});
