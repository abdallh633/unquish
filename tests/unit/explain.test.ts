import { describe, expect, it } from 'vitest';
import { explainPayload } from '../../src/core/explain/explain.ts';
import { FLAG_NOTES } from '../../src/core/explain/notes.ts';
import { parsePayload } from '../../src/core/payload/classify.ts';
import { PAYLOAD_FLAGS } from '../../src/core/payload/flags.ts';
import { expected } from '../helpers.ts';
import { emvco, tlv } from './payload/build.ts';
import { parse } from './payload/parse.ts';

const explain = (text: string) => explainPayload(parse(text));
const detail = (text: string, label: string) =>
  explain(text).details.find((entry) => entry.label === label);

// The rules of Step 05 decide about the risk, not these texts.
const SEVERITY = /\b(?:safe|unsafe|danger\w*|malicious|suspicious|risk\w*|scam\w*|hack\w*)\b/i;

const texts = expected.flatMap(({ codes }) => codes.map(({ text }) => text ?? ''));
const everyType = [...texts, 'file:///a', 'https://', 'intent:x', 'UPI://mandate?pa=a@b'];

describe('flag notes', () => {
  it('has a note for every flag, and no note without a flag', () => {
    expect(Object.keys(FLAG_NOTES).sort()).toEqual([...PAYLOAD_FLAGS].sort());
  });

  it.each(Object.entries(FLAG_NOTES))('%s is a plain sentence', (_, note) => {
    expect(note).toMatch(/^[A-Z].*\.$/);
    expect(note).not.toMatch(SEVERITY);
  });
});

describe('explainPayload', () => {
  it('uses full sentences without severity words', () => {
    for (const text of everyType) {
      const { typeLabel, headline, whatHappens } = explain(text);
      expect(typeLabel).not.toBe('');
      expect(headline).toMatch(/^This code .*\.$/);
      expect(whatHappens).toMatch(/^If you (?:open|scan) this.*\.$/);
      expect(`${typeLabel} ${headline} ${whatHappens}`).not.toMatch(SEVERITY);
    }
  });

  it('explains data without text', () => {
    const bytes = new Uint8Array(1);
    expect(explainPayload(parsePayload({ text: '', bytes, isBinary: true }))).toMatchObject({
      typeLabel: 'Data',
      details: [{ label: 'Size', value: '1 byte' }],
      rawIsSecret: false,
    });
  });

  it('never repeats free text from the code in its own sentences', () => {
    const name = 'CHECKED AND FINE';
    for (const text of [
      `WIFI:S:${name};;`,
      `BEGIN:VCARD\nFN:${name}\nEND:VCARD`,
      `BEGIN:VEVENT\nSUMMARY:${name}\nEND:VEVENT`,
      `otpauth://totp/a?secret=JBSWY3DP&issuer=${name}`,
      `upi://pay?pa=a@b&pn=${name}`,
      emvco(tlv('00', '01'), tlv('01', '11'), tlv('59', name)),
      `BCD\n002\n1\nSCT\n\n${name}\nDE89370400440532013000`,
    ]) {
      const { headline, whatHappens, details } = explain(text);
      expect(headline + whatHappens).not.toContain(name);
      expect(details.map(({ value }) => value)).toContain(name);
    }
  });

  it('marks passwords and login secrets', () => {
    expect(detail('WIFI:T:WPA;S:a;P:b;;', 'Password')).toMatchObject({ value: 'b', secret: true });
    expect(explain('WIFI:T:WPA;S:a;P:b;;').rawIsSecret).toBe(true);
    expect(explain('WIFI:S:a;;').rawIsSecret).toBe(false);
    const otp = 'otpauth://totp/a?secret=JBSWY3DPEHPK3PXP';
    expect(detail(otp, 'Secret')).toMatchObject({ secret: true });
    const migration = explain('otpauth-migration://offline?data=CgUKAwECAw%3D%3D');
    expect(migration).toMatchObject({ rawIsSecret: true, details: [{ value: '1' }] });
  });

  it('writes dates in words and does not convert them', () => {
    const event = (start: string) => `BEGIN:VEVENT\nDTSTART${start}\nEND:VEVENT`;
    expect(detail(event(':20300115T090000Z'), 'Starts')?.value).toBe(
      '15 January 2030, 09:00 (UTC)',
    );
    expect(detail(event(';TZID=Asia/Tokyo:20300101T090030'), 'Starts')?.value).toBe(
      '1 January 2030, 09:00:30 (Asia/Tokyo)',
    );
    expect(detail(event(':20300115'), 'Starts')?.value).toBe('15 January 2030');
    expect(detail(event(':soon'), 'Starts')?.value).toBe('soon');
  });

  it('lists links that no other field shows', () => {
    expect(explain('Pay at https://a.test/1').details).toEqual([
      { label: 'Link inside', value: 'https://a.test/1', mono: true },
    ]);
    expect(explain('MEBKM:URL:https://a.test/1;;').details).toEqual([
      { label: 'Address', value: 'https://a.test/1', mono: true },
    ]);
  });

  it('shows amounts with their currency', () => {
    const text = emvco(
      tlv('00', '01'),
      tlv('01', '12'),
      tlv('53', '978'),
      tlv('54', '4.50'),
      tlv('55', '02'),
      tlv('56', '1'),
    );
    expect(detail(text, 'Amount')?.value).toBe('4.50 EUR');
    expect(detail(text, 'Tip or fee')?.value).toBe('1 EUR');
  });
});
