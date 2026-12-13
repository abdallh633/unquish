import { parsePayload } from '../../../src/core/payload/classify.ts';
import type { ParsedPayload, PayloadType } from '../../../src/core/payload/types.ts';
import { textCode } from '../../helpers.ts';

export const parse = (text: string) => parsePayload(textCode(text));

/** Parses and checks the type, so that the fields of that type can be used. */
export function parseAs<T extends PayloadType>(type: T, text: string) {
  const payload = parse(text);
  if (payload.type !== type) throw new Error(`Expected ${type}, got ${payload.type}`);
  return payload as Extract<ParsedPayload, { type: T }>;
}
