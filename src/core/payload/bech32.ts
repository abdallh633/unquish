/** Bech32 and Bech32m (BIP 173, BIP 350): text with a checksum, used by Bitcoin and Lightning. */

const ALPHABET = 'qpzry9x8gf2tvdw0s3jn54khce6mua7l';
const GENERATOR = [0x3b6a57b2, 0x26508e6d, 0x1ea119fa, 0x3d4233dd, 0x2a1462b3];
const BECH32M = 0x2bc830a3;

export interface Bech32 {
  prefix: string;
  /** 5-bit numbers, without the checksum. */
  data: number[];
  variant: 'bech32' | 'bech32m';
}

/** null when a character, the form or the checksum is wrong. */
export function decodeBech32(text: string): Bech32 | null {
  const lower = text.toLowerCase();
  // Mixed case is not allowed.
  if (text !== lower && text !== text.toUpperCase()) return null;
  const split = lower.lastIndexOf('1');
  const prefix = lower.slice(0, split);
  const numbers = Array.from(lower.slice(split + 1), (char) => ALPHABET.indexOf(char));
  if (split < 1 || numbers.length < 6 || numbers.includes(-1)) return null;

  const codes = Array.from(prefix, (char) => char.charCodeAt(0));
  let checksum = 1;
  for (const value of [...codes.map((c) => c >> 5), 0, ...codes.map((c) => c & 31), ...numbers]) {
    const top = checksum >>> 25;
    checksum = ((checksum & 0x1ffffff) << 5) ^ value;
    for (const [i, part] of GENERATOR.entries()) if ((top >> i) & 1) checksum ^= part;
  }
  if (checksum !== 1 && checksum !== BECH32M) return null;
  return {
    prefix,
    data: numbers.slice(0, -6),
    variant: checksum === 1 ? 'bech32' : 'bech32m',
  };
}

/** Turns 5-bit numbers into bytes. */
export function toBytes(data: readonly number[]): Uint8Array {
  const bytes: number[] = [];
  let buffer = 0;
  let bits = 0;
  for (const value of data) {
    buffer = ((buffer << 5) | value) & 0xfff;
    bits += 5;
    if (bits >= 8) {
      bits -= 8;
      bytes.push((buffer >> bits) & 0xff);
    }
  }
  return Uint8Array.from(bytes);
}
