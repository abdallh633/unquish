import { describe, expect, it } from 'vitest';
import { parseAs } from './parse.ts';

const wifi = (text: string) => parseAs('wifi', text);

describe('Wi-Fi', () => {
  it('reads the fields in any order', () => {
    expect(wifi('WIFI:P:not-real;H:true;T:WPA;S:Northwind Guest;;')).toMatchObject({
      ssid: 'Northwind Guest',
      password: 'not-real',
      security: 'wpa',
      hidden: true,
      transitionDisable: false,
      eap: null,
      links: [],
      flags: ['wifi.hidden'],
    });
  });

  it.each([
    ['T:WPA2;', 'wpa', []],
    ['T:SAE;R:1;', 'wpa3', []],
    ['T:WPA3;', 'wpa3', []],
    ['T:WEP;', 'wep', ['wifi.wep']],
    ['T:nopass;', 'open', ['wifi.open']],
    ['', 'unknown', []],
    ['T:XYZ;', 'unknown', []],
  ])('reads the security type of %j', (type, security, flags) => {
    expect(wifi(`WIFI:${type}S:a;P:b;;`)).toMatchObject({ security, flags });
  });

  it('is open without type and password', () => {
    expect(wifi('WIFI:S:a;;')).toMatchObject({ security: 'open', flags: ['wifi.open'] });
    expect(wifi('wifi:S:a;T:;P:;;')).toMatchObject({ security: 'open', password: null });
  });

  it('handles escapes and quotes', () => {
    expect(wifi(String.raw`WIFI:T:WPA;S:Caf\;e \"A\:1\\\,;P:"a b";;`)).toMatchObject({
      ssid: String.raw`Caf;e "A:1\,`,
      password: 'a b',
      flags: [],
    });
    expect(wifi(String.raw`WIFI:S:\"Home\";;`).ssid).toBe('"Home"');
    expect(wifi('WIFI:S:";;').ssid).toBe('"');
  });

  it('reads a company network', () => {
    expect(wifi('WIFI:T:WPA2-EAP;S:Office;E:PEAP;PH2:MSCHAPV2;I:alex;A:anon;P:x;;')).toMatchObject({
      security: 'enterprise',
      eap: { method: 'PEAP', identity: 'alex', anonymousIdentity: 'anon', phase2: 'MSCHAPV2' },
      flags: ['wifi.enterprise'],
    });
  });

  it.each(['WIFI:', 'WIFI:T:WPA;P:x;;', 'WIFI:S:a;P:b', 'WIFI:S:a;nonsense;;'])(
    'marks %j as malformed',
    (text) => {
      expect(wifi(text).flags).toContain('parse.malformed');
    },
  );

  it('keeps the last field when the end is missing', () => {
    expect(wifi('WIFI:S:a;T:WPA;P:b').password).toBe('b');
  });
});
