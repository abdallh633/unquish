import { describe, expect, it } from 'vitest';
import { parseAs } from './parse.ts';

describe('email', () => {
  it('reads every field of a mailto link', () => {
    expect(
      parseAs(
        'email',
        'mailto:a@example.com,b%2Cc@example.com?CC=d@example.com&bcc=e@example.com' +
          '&subject=Fine%20%26%20fee&body=Pay+now%0D%0Ahttps://a.test/1',
      ),
    ).toMatchObject({
      to: ['a@example.com', 'b,c@example.com'],
      cc: ['d@example.com'],
      bcc: ['e@example.com'],
      subject: 'Fine & fee',
      body: 'Pay+now\r\nhttps://a.test/1',
      links: ['https://a.test/1'],
      flags: [
        'text.contains-link',
        'email.prefilled-body',
        'email.many-recipients',
        'email.hidden-recipients',
      ],
    });
  });

  it('reads MATMSG', () => {
    expect(
      parseAs('email', String.raw`MATMSG:TO:a@example.com;SUB:Hello\; you;BODY:See www.a.test;;`),
    ).toMatchObject({
      to: ['a@example.com'],
      subject: 'Hello; you',
      body: 'See www.a.test',
      links: ['www.a.test'],
      flags: ['text.schemeless-link', 'email.prefilled-body'],
    });
  });

  it('accepts a link without recipient, and marks a broken one', () => {
    expect(parseAs('email', 'mailto:?to=a@example.com').to).toEqual(['a@example.com']);
    expect(parseAs('email', 'mailto:?subject=x').flags).toEqual([]);
    expect(parseAs('email', 'mailto:nobody').flags).toEqual(['parse.malformed']);
  });
});

describe('SMS', () => {
  it.each([
    ['SMSTO:+15550100:PARK: 12', ['+15550100'], 'PARK: 12'],
    ['smsto:+15550100', ['+15550100'], null],
    ['sms:+15550100?body=PARK%2012', ['+15550100'], 'PARK 12'],
    ['sms:+15550100&body=PARK', ['+15550100'], 'PARK'],
    ['sms:+15550100,+15550101?body=', ['+15550100', '+15550101'], null],
    ['sms:+15550100:PARK', ['+15550100'], 'PARK'],
    ['smsto:+15550100?body=Hi', ['+15550100'], 'Hi'],
  ])('reads %s', (text, numbers, body) => {
    expect(parseAs('sms', text)).toMatchObject({ numbers, body, multimedia: false });
  });

  it('sets the flags', () => {
    expect(parseAs('sms', 'MMSTO:12345:Go to https://a.test')).toMatchObject({
      multimedia: true,
      links: ['https://a.test'],
      flags: ['text.contains-link', 'sms.prefilled-body', 'sms.short-code'],
    });
    expect(parseAs('sms', 'sms:abc').flags).toEqual(['parse.malformed']);
  });
});

describe('phone', () => {
  it.each([
    ['tel:+1-555-0100', '+1-555-0100', '+15550100', []],
    ['TEL:+1 (555) 0100;ext=12', '+1 (555) 0100;ext=12', '+15550100', []],
    ['tel:112', '112', '112', ['tel.short-code']],
    ['tel:*%2306%23', '*#06#', '*#06#', ['tel.ussd']],
    ['tel:**21*15550100#', '**21*15550100#', '**21*15550100#', ['tel.ussd']],
    ['tel:+<b>', '+<b>', '+', ['parse.malformed']],
  ])('reads %s', (text, number, dialled, flags) => {
    expect(parseAs('tel', text)).toMatchObject({ number, dialled, flags });
  });
});
