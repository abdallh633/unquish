import { describe, expect, it } from 'vitest';
import { decodeLabel } from '../../../src/core/url/host.ts';
import { parseLink } from '../../../src/core/url/model.ts';

describe('parseLink', () => {
  it('splits a normal link', () => {
    expect(parseLink('https://shop.example.co.uk:8443/menu?table=4#top')).toEqual({
      input: 'https://shop.example.co.uk:8443/menu?table=4#top',
      href: 'https://shop.example.co.uk:8443/menu?table=4#top',
      scheme: 'https',
      username: '',
      password: '',
      hostWritten: 'shop.example.co.uk',
      hostAscii: 'shop.example.co.uk',
      hostUnicode: 'shop.example.co.uk',
      hostKind: 'domain',
      port: '8443',
      path: '/menu',
      query: '?table=4',
      fragment: '#top',
      publicSuffix: 'co.uk',
      isPrivateSuffix: false,
      registrableDomain: 'example.co.uk',
      registrableDomainUnicode: 'example.co.uk',
      subdomain: 'shop',
      schemeAdded: false,
    });
  });

  it.each([
    'https://example.com',
    'HTTPS://EXAMPLE.COM/A',
    ' \n https://exa\tmple.com/ ',
    'https:example.com',
    'https:\\\\example.com\\a',
    'https:/example.com',
    'https://user:pw@example.com/',
    'https://www.example.com@evil.test/login',
    'https://a@b@evil.test/',
    'http://2130706433/',
    'http://0x7f.1/',
    'http://017700000001:8080/',
    'http://[::1]/',
    'http://[::ffff:1.2.3.4]:81/',
    'https://ｅｘａｍｐｌｅ.test/',
    'https://bücher.example/größe',
    'https://a。b.test/',
    'https://%65xample.test/',
    'https://evil.test./',
    'https://exa­mple.test/',
    'intent://scan/#Intent;scheme=zxing;end',
    'mailto:a@example.com',
    'ftp://files.example.com/a',
    'https://',
    'https://a b.test/',
    'https://1.2.3.4.5/',
    'https://example.com:99999/',
    'not a link',
    '',
  ])('gives the same address as the browser: %j', (input) => {
    let expected: URL | null = null;
    try {
      expected = new URL(input);
    } catch {
      // Our link has no scheme, or no browser can open it.
    }
    const link = parseLink(input);
    if (link.schemeAdded) return;
    expect(link.href).toBe(expected?.href ?? null);
    expect(link.hostAscii ?? '').toBe(expected?.hostname ?? '');
    expect(link.username).toBe(expected?.username ?? '');
    expect(link.path).toBe(expected?.pathname ?? '');
  });

  it.each([
    ['www.example.com/menu', 'https://www.example.com/menu'],
    ['example.com:8080/menu', 'https://example.com:8080/menu'],
    ['localhost:3000', 'https://localhost:3000/'],
    ['  example.de/a ', 'https://example.de/a'],
  ])('adds https:// to %j', (input, href) => {
    expect(parseLink(input)).toMatchObject({ href, schemeAdded: true, scheme: 'https' });
  });

  it.each(['tel:12345', 'javascript:alert(1)', 'market://details?id=a.b'])(
    'does not add https:// to %j',
    (input) => {
      expect(parseLink(input).schemeAdded).toBe(false);
    },
  );

  it.each([
    ['https://a.b.gov.my/', 'gov.my', 'b.gov.my', 'a', false],
    ['https://someone.github.io/', 'github.io', 'someone.github.io', null, true],
    ['https://a.name.pages.dev/', 'pages.dev', 'name.pages.dev', 'a', true],
    ['https://github.io/', 'github.io', null, null, true],
    ['https://example.com.secure.test/', 'test', 'secure.test', 'example.com', false],
    ['https://localhost/', 'localhost', null, null, false],
    ['https://evil.test./', 'test', 'evil.test', null, false],
    ['https://1.2.3.4/', null, null, null, false],
  ])('finds the real domain of %s', (input, publicSuffix, domain, subdomain, isPrivateSuffix) => {
    expect(parseLink(input)).toMatchObject({
      publicSuffix,
      registrableDomain: domain,
      subdomain,
      isPrivateSuffix,
    });
  });

  it('shows other alphabets in readable form and keeps the form of the browser', () => {
    expect(parseLink('https://www.bücher.example/')).toMatchObject({
      hostAscii: 'www.xn--bcher-kva.example',
      hostUnicode: 'www.bücher.example',
      registrableDomain: 'xn--bcher-kva.example',
      registrableDomainUnicode: 'bücher.example',
    });
    expect(parseLink('https://xn--bcher-kva.example/').hostUnicode).toBe('bücher.example');
  });

  it.each([
    ['https://user:pw@ExAmple.test:80/', 'ExAmple.test'],
    ['http://0x7f.1/', '0x7f.1'],
    ['http://[::1]:80/', '[::1]'],
    ['https:\\\\a.test\\b', 'a.test'],
    ['a.test:80/x@y', 'a.test'],
  ])('keeps the written host of %s', (input, host) => {
    expect(parseLink(input).hostWritten).toBe(host);
  });
});

describe('decodeLabel', () => {
  it.each([
    ['xn--bcher-kva', 'bücher', true],
    ['xn--fa-hia', 'faß', true],
    ['xn--80ak6aa92e', 'аррӏе', true],
    ['plain', 'plain', true],
    ['xn--a', 'xn--a', false],
    ['xn--99zzzz', 'xn--99zzzz', false],
    ['xn--', 'xn--', false],
    // It decodes to plain ASCII, so no browser makes it.
    ['xn--abc-', 'xn--abc-', false],
  ])('%s → %s', (label, text, valid) => {
    expect(decodeLabel(label)).toEqual({ text, valid });
  });
});
