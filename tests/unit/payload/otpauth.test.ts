import { describe, expect, it } from 'vitest';
import { countProtobufField1 } from '../../../src/core/payload/otpauth.ts';
import { parseAs } from './parse.ts';

const otp = (text: string) => parseAs('otpauth', text);

describe('otpauth', () => {
  it('reads every parameter', () => {
    expect(
      otp(
        'otpauth://totp/Example%3A%20demo@example.com?secret=JBSWY3DPEHPK3PXP&issuer=Example' +
          '&algorithm=SHA256&digits=8&period=60',
      ),
    ).toMatchObject({
      kind: 'totp',
      issuer: 'Example',
      account: 'demo@example.com',
      secret: 'JBSWY3DPEHPK3PXP',
      algorithm: 'SHA256',
      digits: 8,
      period: 60,
      counter: null,
      accounts: null,
      flags: ['otpauth.secret'],
    });
    expect(otp('otpauth://hotp/demo?secret=jbswy3dpehpk3pxp&counter=5')).toMatchObject({
      kind: 'hotp',
      issuer: null,
      account: 'demo',
      counter: 5,
    });
  });

  it('flags two different service names', () => {
    expect(otp('otpauth://totp/Bank:a?secret=JBSWY3DPEHPK3PXP&issuer=Other').flags).toContain(
      'otpauth.issuer-mismatch',
    );
    expect(otp('otpauth://totp/BANK:a?secret=JBSWY3DPEHPK3PXP&issuer=Bank').flags).toEqual([
      'otpauth.secret',
    ]);
  });

  it.each([
    'totp/a',
    'totp/a?secret=',
    'totp/a?secret=JBSW1',
    'totp/a?secret=JBS',
    'x/a?secret=JBSWY3DP',
  ])('marks %s as malformed', (text) => {
    expect(otp(`otpauth://${text}`).flags).toEqual(['parse.malformed', 'otpauth.secret']);
  });
});

describe('otpauth-migration', () => {
  const link = (bytes: number[]) =>
    `otpauth-migration://offline?data=${encodeURIComponent(btoa(String.fromCharCode(...bytes)))}`;

  it('counts the accounts and never returns a secret', () => {
    // Two accounts (field 1, each with a 3-byte secret) and the version (field 2).
    expect(
      otp(link([0x0a, 5, 0x0a, 3, 1, 2, 3, 0x0a, 5, 0x0a, 3, 4, 5, 6, 0x10, 1])),
    ).toMatchObject({
      kind: 'migration',
      accounts: 2,
      secret: null,
      flags: ['otpauth.secret', 'otpauth.migration'],
    });
  });

  it.each([
    link([0x0a, 50, 1]),
    link([0x0b]),
    'otpauth-migration://offline',
    'otpauth-migration://offline?data=%%',
  ])('marks %s as malformed', (text) => {
    expect(otp(text).flags).toContain('parse.malformed');
  });

  it('reads all field types', () => {
    const bytes = [0x09, 0, 0, 0, 0, 0, 0, 0, 0, 0x0d, 0, 0, 0, 0, 0x08, 0xff, 0x01, 0x0a, 0];
    expect(countProtobufField1(Uint8Array.from(bytes))).toBe(1);
    expect(countProtobufField1(Uint8Array.from(Array<number>(20).fill(0xff)))).toBeNull();
  });
});
