import { crc16 } from '../../../src/core/payload/emvco.ts';

/** One EMVCo field. The length counts characters. */
export const tlv = (tag: string, value: string) =>
  `${tag}${String(Array.from(value).length).padStart(2, '0')}${value}`;

/** Puts the fields together and adds a correct checksum. */
export function emvco(...fields: string[]): string {
  const body = `${fields.join('')}6304`;
  return body + crc16(body);
}
