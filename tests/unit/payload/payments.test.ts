import { describe, expect, it } from 'vitest';
import { crc16 } from '../../../src/core/payload/emvco.ts';
import { isValidIban } from '../../../src/core/payload/epc.ts';
import { emvco, tlv } from './build.ts';
import { parse, parseAs } from './parse.ts';

describe('UPI', () => {
  it('reads a payment', () => {
    expect(
      parseAs(
        'upi',
        'upi://pay?pa=northwind@examplebank&pn=Northwind%20Parking&am=45.50&cu=INR' +
          '&tn=Zone%2012&mc=7523&url=https://a.test/bill',
      ),
    ).toMatchObject({
      action: 'pay',
      payee: 'northwind@examplebank',
      payeeName: 'Northwind Parking',
      amount: '45.50',
      currency: 'INR',
      note: 'Zone 12',
      merchantCode: '7523',
      links: ['https://a.test/bill'],
      flags: ['upi.amount-set'],
    });
  });

  it('flags other actions and broken links', () => {
    expect(parseAs('upi', 'upi://mandate?pa=a@b').flags).toEqual(['upi.not-payment']);
    expect(parseAs('upi', 'upi://pay?pn=x').flags).toEqual(['parse.malformed']);
    expect(parseAs('upi', 'upi://pay?pa=a@b&am=-5').flags).toContain('parse.malformed');
  });
});

describe('EMVCo', () => {
  const basic = [tlv('00', '01'), tlv('01', '11')];

  it('has the right checksum algorithm', () => {
    // The published check value of CRC-16/CCITT-FALSE.
    expect(crc16('123456789')).toBe('29B1');
  });

  it('reads a full code', () => {
    const text = emvco(
      tlv('00', '01'),
      tlv('01', '12'),
      tlv('04', '5555000011112222'),
      tlv('26', tlv('00', 'example.northwind') + tlv('01', '123') + tlv('25', 'pay.a.test/qr/1')),
      tlv('52', '7523'),
      tlv('53', '458'),
      tlv('54', '4.50'),
      tlv('55', '03'),
      tlv('57', '2.5'),
      tlv('58', 'MY'),
      tlv('59', 'Café 世界'),
      tlv('60', 'Exampleville'),
      tlv('61', '12345'),
      tlv('62', tlv('01', 'B-1') + tlv('08', '***') + tlv('50', 'x')),
      tlv('64', tlv('00', 'ZH') + tlv('01', '世界')),
    );
    expect(parseAs('emvco', text)).toMatchObject({
      initiation: 'dynamic',
      accounts: [
        { tag: '04', gui: null, values: [{ tag: '04', value: '5555000011112222' }] },
        {
          tag: '26',
          gui: 'example.northwind',
          values: [
            { tag: '01', value: '123' },
            { tag: '25', value: 'pay.a.test/qr/1' },
          ],
        },
      ],
      category: { code: '7523', name: 'Automobile Parking Lots and Garages' },
      currency: { numeric: '458', code: 'MYR', name: 'Malaysian Ringgit' },
      amount: '4.50',
      fee: { kind: 'percent', value: '2.5' },
      country: 'MY',
      merchantName: 'Café 世界',
      merchantCity: 'Exampleville',
      postalCode: '12345',
      additional: [
        { label: 'Bill number', value: 'B-1' },
        { label: 'Purpose', value: '***' },
        { label: 'Other (62-50)', value: 'x' },
        { label: 'Name (other language)', value: '世界' },
      ],
      crcValid: true,
      links: ['pay.a.test/qr/1'],
      flags: ['text.schemeless-link', 'emvco.dynamic', 'emvco.amount-set', 'emvco.fee-set'],
    });
  });

  it('finds a wrong or missing checksum', () => {
    const text = emvco(...basic, tlv('59', 'A'));
    expect(parseAs('emvco', text).flags).toEqual([]);
    expect(parseAs('emvco', text.replace('5901A', '5901B')).flags).toEqual(['emvco.crc-invalid']);
    expect(parseAs('emvco', `${basic.join('')}5901A`).flags).toEqual(['emvco.crc-invalid']);
  });

  it('flags reserved fields, doubles and wrong lengths', () => {
    expect(parseAs('emvco', emvco(...basic, tlv('70', 'x'))).flags).toEqual(['emvco.unknown-tag']);
    const wrong = [tlv('59', 'A') + tlv('59', 'B'), tlv('54', '1,5'), tlv('62', 'zz'), '5999A'];
    for (const extra of wrong) {
      expect(parseAs('emvco', emvco(...basic, extra)).flags).toContain('parse.malformed');
    }
  });

  it('does not take a long number for a payment', () => {
    expect(parse('00020112345678').type).toBe('text');
  });
});

describe('EPC', () => {
  const lines = ['BCD', '002', '1', 'SCT', '', 'Northwind', 'DE89370400440532013000', 'EUR12.30'];

  it('reads a bank transfer', () => {
    expect(parseAs('epc', [...lines, 'GDDS', '', 'Fine, see www.a.test'].join('\n'))).toMatchObject(
      {
        version: '002',
        bic: null,
        beneficiary: 'Northwind',
        iban: 'DE89370400440532013000',
        ibanValid: true,
        amount: '12.30',
        purpose: 'GDDS',
        reference: null,
        text: 'Fine, see www.a.test',
        links: ['www.a.test'],
        flags: ['text.schemeless-link', 'epc.amount-set'],
      },
    );
  });

  it.each([
    ['DE89370400440532013000', true],
    ['de89 3704 0044 0532 0130 00', true],
    ['GB82WEST12345698765432', true],
    ['DE89370400440532013001', false],
    ['DE8937040044053201300', false],
    ['XX89370400440532013000', false],
    ['', false],
  ])('checks the IBAN %j', (iban, valid) => {
    expect(isValidIban(iban)).toBe(valid);
  });

  it('flags a wrong IBAN, amount and form', () => {
    const changed = (index: number, value: string) =>
      parseAs('epc', lines.with(index, value).join('\r\n')).flags;
    expect(changed(6, 'DE89370400440532013001')).toEqual(['epc.iban-invalid', 'epc.amount-set']);
    expect(changed(7, 'USD5')).toEqual(['parse.malformed', 'epc.amount-set']);
    expect(changed(3, 'XXX')).toContain('parse.malformed');
  });
});
