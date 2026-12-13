import { parseQuery, percentDecode, queryValue } from '../text/percent.ts';
import { readFields } from './fields.ts';
import type { Found } from './found.ts';
import type { SchemeText } from './scheme.ts';
import type { EmailPayload, SmsPayload, TelPayload } from './types.ts';

const splitOnce = (text: string, separator: string): [string, string | null] => {
  const at = text.indexOf(separator);
  return at < 0 ? [text, null] : [text.slice(0, at), text.slice(at + separator.length)];
};

const listOf = (text: string) =>
  text
    .split(',')
    .map((part) => part.trim())
    .filter((part) => part !== '');

// Deliberately simple. It only finds broken codes, it does not decide if an address exists.
const looksLikeEmail = (address: string) => /^[^\s@]+@[^\s@]+$/.test(address);

function email(fields: Omit<EmailPayload, 'type'>, found: Found): EmailPayload {
  const everyone = [...fields.to, ...fields.cc, ...fields.bcc];
  found.linksIn(fields.subject);
  found.linksIn(fields.body);
  found.flag('email.prefilled-body', Boolean(fields.body));
  found.flag('email.many-recipients', everyone.length > 1);
  found.flag('email.hidden-recipients', fields.bcc.length > 0);
  found.flag('parse.malformed', !everyone.every(looksLikeEmail));
  return { type: 'email', ...fields };
}

/** RFC 6068 */
export function parseMailto({ rest }: SchemeText, found: Found): EmailPayload {
  const [address, queryText] = splitOnce(rest.split('#', 1)[0] ?? '', '?');
  const query = parseQuery(queryText ?? '');
  // Split first, then decode: '%2C' is a comma inside one address.
  const recipients = (name: string) =>
    (queryText ?? '')
      .split('&')
      .filter((part) => percentDecode(part.split('=', 1)[0] ?? '').toLowerCase() === name)
      .flatMap((part) => listOf(part.slice(part.indexOf('=') + 1)).map(percentDecode));
  return email(
    {
      to: [...listOf(address).map(percentDecode), ...recipients('to')],
      cc: recipients('cc'),
      bcc: recipients('bcc'),
      subject: queryValue(query, 'subject'),
      body: queryValue(query, 'body'),
    },
    found,
  );
}

/** MATMSG:TO:a@example.com;SUB:Hello;BODY:Text;; */
export function parseMatmsg(text: string, found: Found): EmailPayload {
  const { first, values, malformed } = readFields(text.slice('MATMSG:'.length));
  found.flag('parse.malformed', malformed);
  return email(
    {
      to: values('TO').flatMap(listOf),
      cc: values('CC').flatMap(listOf),
      bcc: values('BCC').flatMap(listOf),
      subject: first('SUB'),
      body: first('BODY'),
    },
    found,
  );
}

/** The characters that a phone dials. Letters and spaces are left out. */
const dialled = (number: string) => number.replace(/[^\d+*#]/g, '');
const isShortCode = (number: string) => /^\d{3,6}$/.test(dialled(number));

function sms(
  numbers: string[],
  body: string | null,
  multimedia: boolean,
  found: Found,
): SmsPayload {
  const text = body === '' ? null : body;
  found.linksIn(text);
  found.flag('sms.prefilled-body', text !== null);
  found.flag('sms.short-code', numbers.some(isShortCode));
  found.flag(
    'parse.malformed',
    numbers.some((number) => dialled(number) === ''),
  );
  return { type: 'sms', numbers, body: text, multimedia };
}

/** SMSTO:number:message. Not a real link, so nothing is percent-decoded. */
export function parseSmsto(text: string, found: Found): SmsPayload {
  const multimedia = /^mmsto/i.test(text);
  const [number, message] = splitOnce(text.slice(text.indexOf(':') + 1), ':');
  // Some generators write the link form behind this prefix: 'smsto:+1555?body=Hi'.
  if (message === null && number.includes('?')) return smsLink(number, multimedia, found);
  return sms(listOf(number), message, multimedia, found);
}

function smsLink(rest: string, multimedia: boolean, found: Found): SmsPayload {
  // iPhones also accept 'sms:number&body=text'.
  const at = rest.search(/[?&;]/);
  const numbers = at < 0 ? rest : rest.slice(0, at);
  const query = parseQuery(at < 0 ? '' : (rest.slice(at + 1).split('#', 1)[0] ?? ''));
  let body = queryValue(query, 'body');
  let list = listOf(numbers);
  // 'sms:number:message' is wrong, but many readers accept it.
  const [number, message] = splitOnce(numbers, ':');
  if (message !== null) {
    list = listOf(number);
    body ??= percentDecode(message);
  }
  return sms(list.map(percentDecode), body, multimedia, found);
}

/** RFC 5724 */
export const parseSmsLink = ({ scheme, rest }: SchemeText, found: Found) =>
  smsLink(rest, scheme.startsWith('mms'), found);

/** RFC 3966 */
export function parseTel({ rest }: SchemeText, found: Found): TelPayload {
  const number = percentDecode(rest).trim();
  // Parameters such as ';ext=12' are not dialled.
  const digits = dialled(number.split(';', 1)[0] ?? '');
  found.flag('parse.malformed', !/\d/.test(digits) || /[^\s+*#().,;/\-=\w]/.test(number));
  found.flag('tel.ussd', /[*#]/.test(digits));
  found.flag('tel.short-code', isShortCode(digits));
  return { type: 'tel', number, dialled: digits };
}
