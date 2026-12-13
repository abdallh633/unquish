import type { DecodedCode } from '../decode/types.ts';
import { analyseUnicode } from '../text/unicode.ts';
import type { PayloadFlag } from './flags.ts';
import { percentDecode } from '../text/percent.ts';
import { parseCalendar } from './calendar.ts';
import { parseMecard, parseVcard } from './contact.ts';
import {
  isLightning,
  parseCoin,
  parseEthereum,
  parseLightning,
  parseLightningLink,
} from './crypto.ts';
import { parseEmvco } from './emvco.ts';
import { parseEpc } from './epc.ts';
import { Found } from './found.ts';
import { parseMailto, parseMatmsg, parseSmsLink, parseSmsto, parseTel } from './messages.ts';
import { parseOtpauth, parseOtpauthMigration } from './otpauth.ts';
import { parseBookmark, parseGeo } from './places.ts';
import { type SchemeText, splitScheme } from './scheme.ts';
import {
  isDangerousScheme,
  isKnownApp,
  parseAppLink,
  parseDangerousScheme,
  parseDataUri,
  parseIntent,
  parseJavascript,
  parseUrl,
} from './schemes.ts';
import type { ParsedPayload, PayloadContent } from './types.ts';
import { parseUpi } from './upi.ts';
import { parseWifi } from './wifi.ts';

/** The largest QR code holds 7,089 characters. */
export const MAX_TEXT_LENGTH = 8192;

type TextParser = (text: string, found: Found) => PayloadContent;
type SchemeParser = (text: SchemeText, found: Found) => PayloadContent;

/** Formats with a fixed start that is not a real link scheme. Compared without case. */
const PREFIXES: [prefix: string, parse: TextParser][] = [
  ['WIFI:', parseWifi],
  ['BEGIN:VCARD', parseVcard],
  ['MECARD:', parseMecard],
  ['BEGIN:VEVENT', parseCalendar],
  ['BEGIN:VCALENDAR', parseCalendar],
  ['MATMSG:', parseMatmsg],
  ['MEBKM:', parseBookmark],
  ['SMSTO:', parseSmsto],
  ['MMSTO:', parseSmsto],
];

const SCHEMES: Record<string, SchemeParser> = {
  javascript: parseJavascript,
  data: parseDataUri,
  intent: parseIntent,
  mailto: parseMailto,
  sms: parseSmsLink,
  mms: parseSmsLink,
  tel: parseTel,
  geo: parseGeo,
  otpauth: parseOtpauth,
  'otpauth-migration': parseOtpauthMigration,
  bitcoin: parseCoin,
  litecoin: parseCoin,
  bitcoincash: parseCoin,
  dogecoin: parseCoin,
  monero: parseCoin,
  solana: parseCoin,
  ethereum: parseEthereum,
  lightning: parseLightningLink,
  upi: parseUpi,
};

function plainText(text: string, found: Found): PayloadContent {
  found.linksIn(text);
  return { type: 'text' };
}

/**
 * Many normal texts start like a link: 'Note: closed on Monday', 'Tel: see below',
 * 'example.com:8080/menu'. True when a phone would not open the text as a link.
 */
function isProse({ scheme, rest }: SchemeText): boolean {
  if (scheme === 'javascript' || scheme === 'vbscript') return false;
  if (rest === '') return true;
  // With a space after 'data:' a browser still opens it, if a media type follows.
  if (scheme === 'data') return /^\s/.test(rest) && !/^\s*[\w.+-]+\/[\w.+-]+\s*[;,]/.test(rest);
  if (scheme === 'tel') return !/^\s*[+\d*#(]/.test(percentDecode(rest));
  if (/^\s/.test(rest)) return true;
  if (isKnownApp(scheme) || isDangerousScheme(scheme) || Object.hasOwn(SCHEMES, scheme)) {
    return false;
  }
  if (/^\d{1,5}(?:[/?#]|$)/.test(rest) && scheme.includes('.')) return true;
  return !rest.startsWith('//') && /\s/.test(rest);
}

function parseScheme(text: SchemeText, raw: string, found: Found): PayloadContent {
  found.flag('scheme.obfuscated', text.obfuscated);
  if (text.scheme === 'http' || text.scheme === 'https') return parseUrl(text, raw, found);
  if (isDangerousScheme(text.scheme)) return parseDangerousScheme(text, found);
  const parse = Object.hasOwn(SCHEMES, text.scheme) ? SCHEMES[text.scheme] : undefined;
  return (parse ?? parseAppLink)(text, found);
}

/**
 * The order of the checks:
 * 1. formats with a fixed start, because 'WIFI:' would also look like a scheme: PREFIXES,
 *    then EMVCo (000201), EPC (BCD) and Lightning invoices (lnbc)
 * 2. schemes, read like a browser reads them
 * 3. plain text
 *
 * May throw if a parser has a bug. The fuzz tests use it directly, so that they see the error.
 */
export function parseText(raw: string, found: Found): PayloadContent {
  // Readers drop a byte order mark at the start. The Unicode report still shows it.
  const text = raw.startsWith('﻿') ? raw.slice(1) : raw;
  const start = text.trimStart();
  const upper = start.slice(0, 20).toUpperCase();
  for (const [prefix, parse] of PREFIXES) {
    if (upper.startsWith(prefix)) return parse(start, found);
  }

  // A long number can start with 000201 too.
  if (/^000201\d{2}/.test(start) && !/^\d+$/.test(start.trimEnd())) return parseEmvco(start, found);
  if (/^BCD\r?\n\d{3}\r?\n/.test(start)) return parseEpc(start, found);
  if (isLightning(start.trimEnd())) return parseLightning(start, found);

  // Some generators write 'URL:https://…'.
  const address = /^ur[il]:(?=https?:)/i.test(start) ? start.slice(4) : text;
  const scheme = splitScheme(address);
  if (scheme && !isProse(scheme)) return parseScheme(scheme, address, found);
  return plainText(text, found);
}

/** Finds out what a code contains. Never throws. */
export function parsePayload(
  code: Pick<DecodedCode, 'text' | 'bytes' | 'isBinary'>,
): ParsedPayload {
  const raw = code.text;
  if (code.isBinary) {
    const bytes = code.bytes.length;
    return { type: 'binary', bytes, raw, links: [], flags: [], unicode: analyseUnicode('') };
  }

  const unicode = analyseUnicode(raw);
  const result = (content: PayloadContent, found: Found, ...more: PayloadFlag[]) => {
    for (const flag of more) found.flag(flag);
    found.flag('unicode.bidi', unicode.bidi.length > 0);
    found.flag('unicode.invisible', unicode.invisible.length > 0);
    found.flag('unicode.control', unicode.control.length > 0);
    return { ...content, raw, links: found.links, flags: found.flags, unicode };
  };

  if (raw.length > MAX_TEXT_LENGTH) return result({ type: 'text' }, new Found(), 'parse.too-long');
  const found = new Found();
  try {
    return result(parseText(raw, found), found);
  } catch {
    return result({ type: 'text' }, new Found(), 'parse.malformed');
  }
}
