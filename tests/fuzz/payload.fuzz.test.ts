import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { explainPayload } from '../../src/core/explain/explain.ts';
import { MAX_TEXT_LENGTH, parsePayload, parseText } from '../../src/core/payload/classify.ts';
import { PAYLOAD_FLAGS } from '../../src/core/payload/flags.ts';
import { Found } from '../../src/core/payload/found.ts';
import { countProtobufField1 } from '../../src/core/payload/otpauth.ts';
import { toVisibleSegments } from '../../src/core/text/unicode.ts';
import { textCode } from '../helpers.ts';
import { emvco, tlv } from '../unit/payload/build.ts';
import { parse, parseAs } from '../unit/payload/parse.ts';

// The same inputs in every run. For a longer search, set FUZZ_RUNS (and FUZZ_SEED).
const settings = {
  numRuns: Number(process.env.FUZZ_RUNS ?? 500),
  seed: Number(process.env.FUZZ_SEED ?? 20261213),
};
const timeout = 60_000 + settings.numRuns * 20;

const TYPES = (
  'url wifi email sms tel geo contact calendar bookmark otpauth crypto upi emvco epc intent ' +
  'app-link javascript data-uri dangerous-scheme text binary'
).split(' ');

function expectValid(text: string) {
  // Without the safety net of parsePayload, so that a bug is seen here.
  if (text.length <= MAX_TEXT_LENGTH) parseText(text, new Found());
  const payload = parse(text);
  expect(TYPES).toContain(payload.type);
  expect(payload.raw).toBe(text);
  for (const link of payload.links) expect(link.trim()).not.toBe('');
  expect(new Set(payload.links).size).toBe(payload.links.length);
  for (const flag of payload.flags) expect(PAYLOAD_FLAGS).toContain(flag);
  for (const { label, value } of explainPayload(payload).details) {
    expect(label).not.toBe('');
    expect(typeof value).toBe('string');
    expect(value).not.toBe('');
  }
}

const STARTS = [
  'WIFI:', 'MECARD:', 'MATMSG:', 'MEBKM:', 'SMSTO:', 'sms:', 'tel:', 'geo:', 'mailto:', 'upi://pay?',
  'BEGIN:VCARD\r\n', 'BEGIN:VEVENT\r\n', 'BEGIN:VCALENDAR\n', '000201', 'BCD\n002\n1\nSCT\n',
  'otpauth://totp/', 'otpauth-migration://offline?data=', 'bitcoin:', 'ethereum:', 'lightning:',
  'solana:', 'lnbc1', 'intent://', 'javascript:', 'data:', 'file:', 'http://', 'https://', 'whatsapp://',
]; // prettier-ignore
const PARTS = [
  ';', ':', '\\', '"', ',', '=', '&', '?', '#', '%', '%3A', '%FF', '@', '/', '.', '\r\n', '\n ', '\t', ' ',
  'S:a', 'P:b', 'T:WPA', 'N:', 'TEL:', 'URL:', 'END:VCARD\n', 'END:VEVENT\n', 'DTSTART:20300101', '6304',
  '2604', '0002', '5999', '#Intent;', 'end', 'body=', 'secret=', 'amount=1', 'value=1e18', 'www.a.test',
  'https://b.test', 'ENCODING=QUOTED-PRINTABLE:=C3=', 'PHOTO;VALUE=URI:', '\u202e', '\u200b', '\ud800',
  '\u{1f600}', '\u0000', 'é', '0', '1', '99',
]; // prettier-ignore

describe('parsePayload', () => {
  it.each([
    ['any text', fc.string()],
    ['any Unicode text', fc.string({ unit: 'binary', maxLength: 200 })],
    [
      'parts of real formats',
      fc
        .tuple(
          fc.constantFrom(...STARTS, ''),
          fc.array(fc.oneof(fc.constantFrom(...PARTS, ...STARTS), fc.string({ maxLength: 8 })), {
            maxLength: 40,
          }),
        )
        .map(([start, parts]) => start + parts.join('')),
    ],
  ])('never fails on %s', { timeout }, (_, input) => {
    fc.assert(fc.property(input, expectValid), settings);
  });

  it('shows every character of a text', { timeout }, () => {
    fc.assert(
      fc.property(fc.string({ unit: 'binary' }), (text) => {
        const shown = toVisibleSegments(text).filter(({ kind }) => kind === 'text');
        const hidden = toVisibleSegments(text).filter(({ kind }) => kind === 'hidden');
        const length = shown.reduce((sum, segment) => sum + Array.from(segment.text).length, 0);
        expect(length + hidden.length).toBe(Array.from(text).length);
      }),
      settings,
    );
  });

  it('counts protobuf fields in any bytes', { timeout }, () => {
    fc.assert(
      fc.property(fc.uint8Array({ maxLength: 200 }), (bytes) => {
        const count = countProtobufField1(bytes);
        expect(count === null || count <= bytes.length).toBe(true);
      }),
      settings,
    );
  });
});

describe('round trips', () => {
  const escaped = (text: string) => text.replace(/[\\;,:"]/g, (char) => `\\${char}`);

  it('reads back any Wi-Fi network', { timeout }, () => {
    const text = fc.string({ unit: 'grapheme', minLength: 1, maxLength: 32 });
    fc.assert(
      fc.property(text, text, fc.boolean(), (ssid, password, hidden) => {
        const code = `WIFI:T:WPA;S:${escaped(ssid)};P:${escaped(password)};H:${String(hidden)};;`;
        expect(parseAs('wifi', code)).toMatchObject({ ssid, password, hidden, security: 'wpa' });
      }),
      settings,
    );
  });

  it('reads back any shop payment, and sees every changed character', { timeout }, () => {
    const name = fc.string({ unit: 'grapheme-ascii', minLength: 1, maxLength: 25 });
    const amount = fc.integer({ min: 1, max: 9_999_999 }).map((cents) => (cents / 100).toFixed(2));
    fc.assert(
      fc.property(name, name, amount, fc.nat(), (merchantName, merchantCity, price, at) => {
        const code = emvco(
          tlv('00', '01'), tlv('01', '11'), tlv('53', '978'), tlv('54', price),
          tlv('58', 'XX'), tlv('59', merchantName), tlv('60', merchantCity),
        ); // prettier-ignore
        // A text that ends with a space would be cut, but here the checksum is the end.
        expect(parseAs('emvco', code)).toMatchObject({
          merchantName, merchantCity, amount: price, crcValid: true,
        }); // prettier-ignore

        // Not the first 6 characters (they make it a payment code) and not the checksum's letters,
        // where a and A are the same.
        const position = 8 + (at % (code.length - 12));
        const changed =
          code.slice(0, position) + (code[position] === 'x' ? 'y' : 'x') + code.slice(position + 1);
        expect(parse(changed).flags).toContain('emvco.crc-invalid');
      }),
      settings,
    );
  });
});

describe('slow input', () => {
  const fill = (start: string, part: string) =>
    (start + part.repeat(MAX_TEXT_LENGTH)).slice(0, MAX_TEXT_LENGTH);
  const REPEATED = [...PARTS, ';'.repeat(3), 'a:b;', 'a.', '.,', 'a@', 'http://', 'a,!', '((', ' \n', '\n\t', '=\n', 'BEGIN:VALARM\n', 'x=y&', '%C3%A9', '0101', 'www.a.test,!']; // prettier-ignore

  it.each(STARTS)('reads the longest %j quickly', (start) => {
    for (const part of REPEATED) {
      const code = textCode(fill(start, part));
      // The best of three, because a busy computer can make one run slow.
      const times = [1, 2, 3].map(() => {
        const before = performance.now();
        explainPayload(parsePayload(code));
        return performance.now() - before;
      });
      expect(Math.min(...times), JSON.stringify(part)).toBeLessThan(50);
    }
  });
});
