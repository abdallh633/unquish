import { describe, expect, it } from 'vitest';
import { decodeBech32 } from '../../../src/core/payload/bech32.ts';
import { parse, parseAs } from './parse.ts';

const coin = (text: string) => parseAs('crypto', text);
// Examples from the public standards BIP 173, BIP 350, BIP 321, LUD-01 and EIP-681.
const SEGWIT = 'bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t4';
const TAPROOT = 'bc1p0xlxvlhemja6c4dqv22uapctqupfhlxm9h8z3k2e72q4k9hcz7vqzk5jj0';
const ACCOUNT = '0x8e23ee67d1332ad560396262c48ffbb01f93d052';
const CONTRACT = '0x89205a3a3b2a69de6dbf7f01ed13b2108b2c43e7';

describe('bech32', () => {
  it('checks the checksum', () => {
    expect(decodeBech32(SEGWIT)).toMatchObject({ prefix: 'bc', variant: 'bech32' });
    expect(decodeBech32(TAPROOT)).toMatchObject({ prefix: 'bc', variant: 'bech32m' });
    expect(decodeBech32(SEGWIT.toUpperCase())?.prefix).toBe('bc');
    const wrong = [SEGWIT.replace('w5', 'w6'), `B${SEGWIT.slice(1)}`, 'bc1', '', '1qqqqqqq'];
    for (const text of wrong) expect(decodeBech32(text)).toBeNull();
  });
});

describe('Bitcoin and similar coins', () => {
  it('reads every parameter', () => {
    expect(
      coin(`bitcoin:${SEGWIT}?amount=0.001&label=Northwind&message=See%20www.a.test`),
    ).toMatchObject({
      currency: 'Bitcoin',
      address: SEGWIT,
      amount: '0.001',
      unit: 'BTC',
      label: 'Northwind',
      message: 'See www.a.test',
      network: null,
      links: ['www.a.test'],
      flags: ['text.schemeless-link', 'crypto.amount-set'],
    });
  });

  it.each([
    `BITCOIN:${SEGWIT.toUpperCase()}`,
    `bitcoin:${TAPROOT}`,
    'bitcoin:175tWpb8K1S7NmH4Zx6rewF9WQrcZv245W',
    'bitcoin:?lightning=lnbc420bogusinvoice',
    'bitcoincash:qpm2qsznhks23z7629mms6s4cwef74vcwvy22gdx6a',
    `solana:${'A'.repeat(44)}`,
  ])('accepts %s', (text) => {
    expect(coin(text).flags).toEqual([]);
  });

  it.each([
    `bitcoin:${SEGWIT.replace('w5', 'w6')}`,
    'bitcoin:bc1qexampleexampleexampleexampleexample00',
    'bitcoin:?amount=1',
    'dogecoin:x',
    'monero:4abc',
  ])('finds a wrong address in %s', (text) => {
    expect(coin(text).flags).toContain('crypto.address-invalid');
  });

  it('names the test network and marks a wrong amount', () => {
    expect(coin('bitcoin:tb1qw508d6qejxtdg4y5r3zarvary0c5xw7kxpjzsx?amount=1,5')).toMatchObject({
      network: 'test network',
      flags: ['parse.malformed', 'crypto.amount-set'],
    });
  });

  it('finds the address of a Solana request', () => {
    expect(coin('solana:https://pay.test/tx?id=1')).toMatchObject({
      links: ['https://pay.test/tx?id=1'],
      flags: [],
    });
  });
});

describe('Lightning', () => {
  it.each([
    ['lnbc2500u1xyz', '0.0025', null],
    ['lnbc20m1xyz', '0.02', null],
    ['lnbc9678785340p1xyz', '0.00967878534', null],
    ['lntb1xyz', null, 'test network'],
    ['lnbc21xyz', '2', null],
  ])('reads the amount in %s', (text, amount, network) => {
    expect(coin(`lightning:${text}`)).toMatchObject({
      currency: 'Bitcoin Lightning',
      amount,
      network,
    });
  });

  it('recognises an invoice without a scheme', () => {
    expect(parse(`LNBC1${'Q'.repeat(60)}`).type).toBe('crypto');
    expect(parse('lnbc is short for').type).toBe('text');
  });

  it('unpacks the hidden address of an LNURL', () => {
    // The example of LUD-01.
    const lnurl =
      'LNURL1DP68GURN8GHJ7UM9WFMXJCM99E3K7MF0V9CXJ0M385EKVCENXC6R2C35XVUKXEFCV5MKVV34X5EKZD3EV5' +
      '6NYD3HXQURZEPEXEJXXEPNXSCRVWFNV9NXZCN9XQ6XYEFHVGCXXCMYXYMNSERXFQ5FNS';
    const payload = coin(lnurl);
    expect(payload.links).toHaveLength(1);
    expect(payload.links[0]).toMatch(/^https:\/\/service\.com\/api\?q=3fc3645b/);
    expect(payload.flags).toEqual([]);
  });
});

describe('Ethereum', () => {
  it('converts wei to ether without rounding', () => {
    expect(coin(`ethereum:${ACCOUNT}?value=2.014e18`)).toMatchObject({
      address: ACCOUNT,
      amount: '2.014',
      unit: 'ETH',
      token: null,
      flags: ['crypto.amount-set'],
    });
    expect(coin(`ethereum:pay-${ACCOUNT}@11155111?value=1`)).toMatchObject({
      amount: '0.000000000000000001',
      network: 'test network (Sepolia)',
    });
    expect(coin(`ethereum:${ACCOUNT}@99`).network).toBe('network number 99');
  });

  it('shows who really gets the tokens', () => {
    expect(coin(`ethereum:${CONTRACT}/transfer?address=${ACCOUNT}&uint256=1`)).toMatchObject({
      address: ACCOUNT,
      token: CONTRACT,
      amount: '1',
      contractFunction: 'transfer',
      // A normal token payment gives nobody power over other tokens.
      flags: ['crypto.amount-set'],
    });
  });

  it('accepts names and flags other functions', () => {
    expect(coin('ethereum:shop.example/approve')).toMatchObject({
      contractFunction: 'approve',
      flags: ['crypto.contract-call'],
    });
  });

  it.each([`${ACCOUNT}?value=1.5`, `${ACCOUNT}?value=x`, `${ACCOUNT}@x`])(
    'marks %s as malformed',
    (text) => {
      expect(coin(`ethereum:${text}`).flags).toContain('parse.malformed');
    },
  );
});
