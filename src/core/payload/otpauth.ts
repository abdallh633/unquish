import { parseQuery, percentDecode, queryValue } from '../text/percent.ts';
import type { Found } from './found.ts';
import type { SchemeText } from './scheme.ts';
import type { OtpauthPayload } from './types.ts';

const wholeNumber = (text: string | null) =>
  text !== null && /^\d{1,15}$/.test(text) ? Number(text) : null;

/** Base32 has no checksum, so only the letters and the length can be wrong. */
function isBase32(secret: string): boolean {
  const letters = secret.replace(/[\s-]/g, '').replace(/={1,6}$/, '');
  // 8 letters hold 5 bytes. With 1, 3 or 6 letters left over, a part is missing.
  return /^[a-z2-7]+$/i.test(letters) && ![1, 3, 6].includes(letters.length % 8);
}

/** https://github.com/google/google-authenticator/wiki/Key-Uri-Format */
export function parseOtpauth({ rest }: SchemeText, found: Found): OtpauthPayload {
  const question = rest.indexOf('?');
  const path = (question < 0 ? rest : rest.slice(0, question)).replace(/^\/\//, '');
  const query = parseQuery(question < 0 ? '' : rest.slice(question + 1));
  const slash = path.indexOf('/');
  const type = (slash < 0 ? path : path.slice(0, slash)).toLowerCase();
  const label = percentDecode(slash < 0 ? '' : path.slice(slash + 1)).trim();

  const colon = label.indexOf(':');
  const labelIssuer = colon < 0 ? null : label.slice(0, colon).trim();
  const issuer = queryValue(query, 'issuer')?.trim() ?? null;
  const secret = queryValue(query, 'secret') ?? null;
  const kind = type === 'totp' || type === 'hotp' ? type : 'unknown';

  found.linksInQuietly(label);
  found.linksInQuietly(issuer);
  found.flag('otpauth.secret');
  found.flag(
    'otpauth.issuer-mismatch',
    Boolean(labelIssuer && issuer) && labelIssuer?.toLowerCase() !== issuer?.toLowerCase(),
  );
  found.flag('parse.malformed', kind === 'unknown' || !secret || !isBase32(secret));
  return {
    type: 'otpauth',
    kind,
    issuer: issuer ?? labelIssuer,
    account: (colon < 0 ? label : label.slice(colon + 1).trim()) || null,
    secret: secret === '' ? null : secret,
    algorithm: queryValue(query, 'algorithm'),
    digits: wholeNumber(queryValue(query, 'digits')),
    period: wholeNumber(queryValue(query, 'period')),
    counter: wholeNumber(queryValue(query, 'counter')),
    accounts: null,
  };
}

/** Counts the entries of field 1 in a protobuf message. null when the bytes are not valid. */
export function countProtobufField1(bytes: Uint8Array): number | null {
  let at = 0;
  let count = 0;
  const readNumber = (): number | null => {
    let value = 0;
    for (let shift = 0; shift < 64; shift += 7) {
      const byte = bytes[at++];
      if (byte === undefined) return null;
      value += (byte & 0x7f) * 2 ** shift;
      if (byte < 0x80) return value;
    }
    return null;
  };
  while (at < bytes.length) {
    const key = readNumber();
    if (key === null) return null;
    const field = Math.floor(key / 8);
    const wireType = key % 8;
    if (wireType === 0) {
      if (readNumber() === null) return null;
    } else if (wireType === 2) {
      const length = readNumber();
      if (length === null) return null;
      at += length;
      if (field === 1) count++;
    } else if (wireType === 1) at += 8;
    else if (wireType === 5) at += 4;
    else return null;
    if (field === 0 || at > bytes.length) return null;
  }
  return count;
}

/** The export of Google Authenticator. Only the number of accounts is read, never the secrets. */
export function parseOtpauthMigration({ rest }: SchemeText, found: Found): OtpauthPayload {
  const question = rest.indexOf('?');
  const data = queryValue(parseQuery(question < 0 ? '' : rest.slice(question + 1)), 'data') ?? '';
  let accounts: number | null = null;
  try {
    const binary = atob(data.replace(/[ -]/g, '+').replaceAll('_', '/'));
    accounts = countProtobufField1(Uint8Array.from(binary, (char) => char.charCodeAt(0)));
  } catch {
    // Not base64. Flagged as malformed below.
  }
  found.flag('otpauth.secret');
  found.flag('otpauth.migration');
  found.flag('parse.malformed', !accounts);
  return {
    type: 'otpauth',
    kind: 'migration',
    issuer: null,
    account: null,
    secret: null,
    algorithm: null,
    digits: null,
    period: null,
    counter: null,
    accounts,
  };
}
