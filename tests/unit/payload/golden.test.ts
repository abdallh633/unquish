import { describe, expect, it } from 'vitest';
import { explainPayload } from '../../../src/core/explain/explain.ts';
import { PAYLOAD_FLAGS } from '../../../src/core/payload/flags.ts';
import { expected } from '../../helpers.ts';
import { parse } from './parse.ts';

const fixtures = expected.filter(({ group }) => group === 'payload');
const textOf = (name: string) => {
  const text = fixtures.find(({ file }) => file === `payload/${name}.png`)?.codes[0]?.text;
  if (!text) throw new Error(`No test image: ${name}`);
  return text;
};

describe('payload test images', () => {
  it.each(
    fixtures.map(({ file, payloadType, codes }) => [file, payloadType, codes[0]?.text ?? '']),
  )('%s is %s', (_, type, text) => {
    const payload = parse(text);
    expect(payload.type).toBe(type);
    expect(payload.raw).toBe(text);
    const explanation = explainPayload(payload);
    expect(explanation.notes).toHaveLength(payload.flags.length);
    if (type !== 'text') expect(explanation.details).not.toEqual([]);
  });

  it.each([
    ['wifi', { ssid: 'Northwind Guest', password: 'not-a-real-password', flags: [] }],
    ['wifi-escaped', { ssid: 'Caf;e "Northwind"', password: 'not:real', flags: [] }],
    ['vcard-21-qp', { name: 'Jörg Müller', phones: ['+15550101'] }],
    ['vcard-photo-url', { flags: ['contact.remote-photo'] }],
    ['ical-attach', { links: ['https://files.example/invoice.pdf'] }],
    ['otpauth-migration', { accounts: 2, secret: null }],
    ['ethereum-transfer', { address: `0x${'2'.repeat(40)}`, network: null, amount: '5000000' }],
    ['lightning', { amount: '0.0025', flags: ['crypto.amount-set', 'crypto.address-invalid'] }],
    ['emvco', { merchantName: 'Northwind Parking', crcValid: true, flags: ['emvco.amount-set'] }],
    ['emvco-wrong-crc', { amount: '9.50', crcValid: false }],
    ['epc', { ibanValid: true, amount: '12.30', text: 'Zone 12' }],
    ['epc-wrong-iban', { ibanValid: false }],
    ['tel-ussd', { dialled: '**21*15550100#', flags: ['tel.ussd'] }],
    ['javascript-obfuscated', { code: 'alert(1)', flags: ['scheme.obfuscated'] }],
    ['text-bidi', { flags: ['unicode.bidi'] }],
  ])('%s has the right fields', (name, fields) => {
    expect(parse(textOf(name))).toMatchObject(fields);
  });

  it('every type has at least one image', () => {
    const missing = ['binary', 'dangerous-scheme'];
    const types = new Set(fixtures.map(({ payloadType }) => payloadType));
    expect(types.size).toBe(21 - missing.length);
    expect(PAYLOAD_FLAGS.length).toBe(new Set(PAYLOAD_FLAGS).size);
  });
});
